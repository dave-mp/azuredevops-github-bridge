import { simpleGit, SimpleGit } from 'simple-git';
import config from './config.js';
import * as fs from 'fs';
import * as path from 'path';

export class GitClient {
    private git: SimpleGit;
    private repoPath: string;

    constructor() {
        this.repoPath = config.get('githubRepoPath');
        if (!this.repoPath) {
            throw new Error("GitHub repository path not configured. Run 'init' first.");
        }
        this.git = simpleGit(this.repoPath);
    }

    async ensureRepo() {
        if (!fs.existsSync(this.repoPath)) {
            throw new Error(`Repository path ${this.repoPath} does not exist.`);
        }
        const isRepo = await this.git.checkIsRepo();
        if (!isRepo) {
            throw new Error(`Path ${this.repoPath} is not a git repository.`);
        }
    }

    async createDummyCommit(date: Date, message: string) {
        // Set environment variables for the commit date
        const env = {
            ...process.env,
            GIT_AUTHOR_DATE: date.toISOString(),
            GIT_COMMITTER_DATE: date.toISOString(),
        };

        // Create an empty commit
        // We use --allow-empty to avoid needing to change files
        await this.git.env(env).commit(message, { '--allow-empty': null });
    }

    async getExistingMessages(): Promise<Set<string>> {
        const log = await this.git.log();
        const messages = new Set<string>();
        for (const entry of log.all) {
            messages.add(entry.message);
        }
        return messages;
    }

    async push() {
        await this.git.push();
    }
}
