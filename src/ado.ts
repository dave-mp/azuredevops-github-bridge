import * as azdev from "azure-devops-node-api";
// import * as git from "azure-devops-node-api/GitApi"; // Deep import fails in ESM
// import { GitCommitRef } from "azure-devops-node-api/interfaces/GitInterfaces"; // Deep import fails in ESM
import config from "./config.js";

// Define a minimal interface for GitCommitRef if we can't import it
interface GitCommitRef {
    comment?: string;
    author?: {
        date?: Date;
        email?: string;
    };
    committer?: {
        email?: string;
    };
}

export class AdoClient {
    private connection: azdev.WebApi;
    private gitApi: Promise<any>;

    constructor() {
        const orgUrl = config.get('adoOrgUrl');
        const token = config.get('adoPat');

        if (!orgUrl || !token) {
            throw new Error("Azure DevOps configuration missing. Run 'init' first.");
        }

        const authHandler = azdev.getPersonalAccessTokenHandler(token);
        this.connection = new azdev.WebApi(orgUrl, authHandler);
        this.gitApi = this.connection.getGitApi();
    }

    async getCommits(repoName: string, fromDate: Date): Promise<GitCommitRef[]> {
        const api = await this.gitApi;
        const project = config.get('adoProject');

        // First get the repo ID
        const repos = await api.getRepositories(project);
        const repo = repos.find((r: any) => r.name === repoName);

        if (!repo || !repo.id) {
            throw new Error(`Repository ${repoName} not found.`);
        }

        // Get commits
        // We need to filter by author. Since the API search criteria is limited, 
        // we might need to fetch more and filter client-side or use search criteria if possible.
        // For now, let's fetch and filter.
        // Note: GitQueryCommitsCriteria can filter by author and fromDate.

        const searchCriteria = {
            fromDate: fromDate.toISOString(),
            itemVersion: { version: "main" }, // Default to main branch for now? Or iterate all?
            // author: "Me" // This usually requires the exact display name or email. 
            // Better to fetch and filter if we don't know the exact ADO user string.
        };

        const commits = await api.getCommits(repo.id, searchCriteria);

        // Filter by current user (we need to know who the user is)
        // For simplicity, let's assume the user configures their email or we check the connection.
        // Actually, let's just return all for now and let the caller filter or add an email config.
        // Ideally we should ask the user for their ADO email.

        return commits;
    }

    async getCurrentUserEmail(): Promise<string | undefined> {
        const connData = await this.connection.connect();
        return connData?.authenticatedUser?.providerDisplayName; // This might not be the email.
        // Let's rely on config for email to be safe.
    }
}
