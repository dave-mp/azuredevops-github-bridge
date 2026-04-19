#!/usr/bin/env node
import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import config from './config.js';
import { AdoClient } from './ado.js';
import { GitClient } from './git.js';

const program = new Command();

program
    .name('ado-gh-bridge')
    .description('Bridge Azure DevOps contributions to GitHub')
    .version('1.0.0');

program.command('init')
    .description('Initialize configuration')
    .action(async () => {
        const answers = await inquirer.prompt([
            {
                type: 'input',
                name: 'adoOrgUrl',
                message: 'Azure DevOps Organization URL (e.g., https://dev.azure.com/myorg):',
                default: config.get('adoOrgUrl')
            },
            {
                type: 'password',
                name: 'adoPat',
                message: 'Azure DevOps PAT:',
                default: config.get('adoPat')
            },
            {
                type: 'input',
                name: 'adoProject',
                message: 'Azure DevOps Project Name:',
                default: config.get('adoProject')
            },
            {
                type: 'input',
                name: 'adoBranch',
                message: 'Branch to sync (default: main):',
                default: config.get('adoBranch')
            },
            {
                type: 'input',
                name: 'adoAuthorName',
                message: 'Author Name to filter by (optional, for server-side filtering):',
                default: config.get('adoAuthorName')
            },
            {
                type: 'input',
                name: 'adoEmail',
                message: 'Your Azure DevOps Email (to filter commits):',
                default: config.get('adoEmail')
            },
            {
                type: 'input',
                name: 'adoRepos',
                message: 'Repositories to sync (comma separated):',
                default: config.get('adoRepos').join(',')
            },
            {
                type: 'input',
                name: 'githubRepoPath',
                message: 'Local path to the shadow GitHub repository:',
                default: config.get('githubRepoPath')
            }
        ]);

        config.set('adoOrgUrl', answers.adoOrgUrl);
        config.set('adoPat', answers.adoPat);
        config.set('adoProject', answers.adoProject);
        config.set('adoBranch', answers.adoBranch);
        config.set('adoAuthorName', answers.adoAuthorName);
        config.set('adoEmail', answers.adoEmail);
        config.set('adoRepos', answers.adoRepos.split(',').map((s: string) => s.trim()));
        config.set('githubRepoPath', answers.githubRepoPath);

        console.log(chalk.green('Configuration saved!'));
    });

program.command('sync')
    .description('Sync contributions')
    .option('--reset', 'Reset the sync history to start from scratch')
    .action(async (options) => {
        try {
            console.log(chalk.blue('Starting sync...'));

            const adoClient = new AdoClient();
            const gitClient = new GitClient();

            await gitClient.ensureRepo();

            if (options.reset) {
                console.log(chalk.yellow('Resetting sync history...'));
                config.set('lastSyncDate', new Date(0).toISOString());
            }

            const lastSync = new Date(config.get('lastSyncDate'));
            console.log(`Fetching commits since ${lastSync.toISOString()}...`);

            const repos = config.get('adoRepos');
            const email = config.get('adoEmail');
            let totalCommits = 0;

            // Load existing commit messages for dedup when resetting
            let existingMessages: Set<string> | undefined;
            if (options.reset) {
                existingMessages = await gitClient.getExistingMessages();
                console.log(`Found ${existingMessages.size} existing commits in shadow repo for dedup.`);
            }

            for (const repoName of repos) {
                console.log(`Processing repo: ${repoName}`);
                try {
                    const commits = await adoClient.getCommits(repoName, lastSync);

                    // Filter by email/author and sort by date (oldest first)
                    const myCommits = commits
                        .filter(c => {
                            // If server-side filtering was done by author name, we can trust it,
                            // but let's double check if email is also provided.
                            // If authorName is provided, we assume the API returned correct commits.
                            // If not, we fall back to email check.
                            const authorName = config.get('adoAuthorName');
                            if (authorName) return true; // Trust server-side filter

                            const email = config.get('adoEmail');
                            return c.author?.email === email || c.committer?.email === email;
                        })
                        .sort((a, b) => {
                            const dateA = a.author?.date ? new Date(a.author.date).getTime() : 0;
                            const dateB = b.author?.date ? new Date(b.author.date).getTime() : 0;
                            return dateA - dateB;
                        });

                    console.log(`Found ${myCommits.length} new commits in ${repoName}`);

                    let skipped = 0;
                    for (const commit of myCommits) {
                        if (commit.author?.date) {
                            const date = new Date(commit.author.date);
                            const message = `Contribution from ${repoName}: ${commit.comment || 'No message'}`;

                            if (existingMessages?.has(message)) {
                                skipped++;
                                continue;
                            }

                            await gitClient.createDummyCommit(date, message);
                            totalCommits++;
                        }
                    }

                    if (skipped > 0) {
                        console.log(chalk.yellow(`Skipped ${skipped} duplicate commits in ${repoName}.`));
                    }
                } catch (error: any) {
                    console.error(chalk.red(`Error processing ${repoName}: ${error.message}`));
                }
            }

            if (totalCommits > 0) {
                console.log(chalk.blue(`Pushing ${totalCommits} commits to GitHub...`));
                await gitClient.push();
                config.set('lastSyncDate', new Date().toISOString());
                console.log(chalk.green('Sync complete!'));
            } else {
                console.log(chalk.yellow('No new contributions found.'));
            }

        } catch (error: any) {
            console.error(chalk.red(`Sync failed: ${error.message}`));
        }
    });

program.parse();
