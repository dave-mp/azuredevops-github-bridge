import Conf from 'conf';

interface ConfigSchema {
    adoPat: string;
    adoOrgUrl: string;
    adoProject: string; // Optional, if not provided, searches all projects
    adoBranch: string; // Branch to search commits in
    adoAuthorName: string; // Author name to filter by (server-side)
    adoEmail: string; // Email to filter commits by
    adoRepos: string[]; // List of repo names to sync
    githubPat: string;
    githubRepoPath: string; // Local path to the shadow repo
    lastSyncDate: string; // ISO string
}

const config = new Conf<ConfigSchema>({
    projectName: 'ado-gh-bridge',
    defaults: {
        adoPat: '',
        adoOrgUrl: '',
        adoProject: '',
        adoBranch: 'main',
        adoAuthorName: '',
        adoEmail: '',
        adoRepos: [],
        githubPat: '',
        githubRepoPath: '',
        lastSyncDate: new Date(0).toISOString()
    }
});

export default config;
