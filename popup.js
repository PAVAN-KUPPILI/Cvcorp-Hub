document.addEventListener("DOMContentLoaded", initializePopup);

async function initializePopup() {
    chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName === "local" && changes.solvedCount) {
            const solvedCount = document.getElementById("solvedCount");
            if (solvedCount) {
                solvedCount.textContent = displayCount(changes.solvedCount.newValue);
            }
        }
    });

    try {
        const settings = await chrome.storage.local.get([
            "githubUsername",
            "githubRepo",
            "githubToken",
            "solvedCount",
            "currentStreak",
            "bestStreak",
            "altSolutions"
        ]);

        if (hasSavedCredentials(settings)) {
            showDashboard(settings);
        } else {
            showSettings(settings, false);
        }
    } catch (error) {
        console.error("Unable to load CVCorpHub settings:", error);
        showStorageError();
    }
}

function hasSavedCredentials(settings) {
    return Boolean(
        settings.githubUsername &&
        settings.githubRepo &&
        settings.githubToken
    );
}

function showSettings(settings, canGoBack) {
    document.body.innerHTML = `
        <main class="popup-shell">
            <header class="popup-header">
                <img src="assets/image.png" alt="" class="brand-icon">
                <div>
                    <h1>CVCorpHub</h1>
                    <p>${canGoBack ? "Manage your repository settings" : "Connect your GitHub repository"}</p>
                </div>
            </header>

            <form class="settings-form" autocomplete="on">
                <label for="username">GitHub username</label>
                <input id="username" name="username" type="text" placeholder="e.g. octocat" autocomplete="username" required>

                <label for="repo">Repository name</label>
                <input id="repo" name="repo" type="text" placeholder="e.g. coding-solutions" required>

                <label for="token">GitHub personal access token</label>
                <input id="token" name="token" type="password" placeholder="Enter your token" autocomplete="current-password" required>

                <button id="saveBtn" type="submit">Save configuration</button>
                ${canGoBack ? '<button id="backBtn" class="secondary-button" type="button">Back to dashboard</button>' : ""}
                <p class="form-note">Your GitHub token is stored in this browser's extension storage.</p>
                <p class="status-message" role="status" aria-live="polite"></p>
            </form>
        </main>
    `;

    document.getElementById("username").value = settings.githubUsername || "";
    document.getElementById("repo").value = settings.githubRepo || "";
    document.getElementById("token").value = settings.githubToken || "";

    const form = document.querySelector(".settings-form");
    const saveButton = document.getElementById("saveBtn");
    const status = document.querySelector(".status-message");

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const fields = [
            document.getElementById("username"),
            document.getElementById("repo"),
            document.getElementById("token")
        ];
        fields.forEach((field) => {
            field.setCustomValidity(field.value.trim() ? "" : "This field is required.");
        });
        if (!form.reportValidity()) {
            return;
        }

        saveButton.disabled = true;
        status.textContent = "Saving settings…";
        status.classList.remove("error-message");

        const updatedSettings = {
    githubUsername: fields[0].value.trim(),
    githubRepo: fields[1].value.trim(),
    githubToken: fields[2].value.trim(),

    solvedCount:
        settings.solvedCount || 0,

    currentStreak:
        settings.currentStreak || 0,

    bestStreak:
        settings.bestStreak || 0,

    altSolutions:
        settings.altSolutions || 0,

    lastSolvedDate:
        settings.lastSolvedDate || null
};

        try {
            await chrome.storage.local.set(updatedSettings);
            showDashboard({ ...settings, ...updatedSettings });
        } catch (error) {
            console.error("Unable to save CVCorpHub settings:", error);
            status.textContent = "Could not save settings. Please try again.";
            status.classList.add("error-message");
            saveButton.disabled = false;
        }
    });

    if (canGoBack) {
        document.getElementById("backBtn").addEventListener("click", () => {
            showDashboard(settings);
        });
    }
}

function showDashboard(settings) {
    document.body.innerHTML = `
        <main class="popup-shell dashboard">
            <header class="popup-header">
                <img src="assets/image.png" alt="" class="brand-icon">
                <div>
                    <h1>CVCorpHub</h1>
                    <p class="dashboard-subtitle">Your coding progress is secured</p>
                </div>
            </header>

            <section class="dashboard-details" aria-label="Repository and coding progress">
                <div class="detail-row">
                    <span class="detail-label">GitHub user</span>
                    <span class="detail-value" id="githubUsername"></span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Repository</span>
                    <div class="repo-line">
                        <span class="detail-value" id="githubRepo"></span>
                        <button id="openRepo" class="repo-open" type="button" aria-label="Open GitHub repository" title="Open repository">↗</button>
                    </div>
                </div>
                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-number" id="solvedCount"></div>
                        <div class="stat-label">Solved</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-number" id="currentStreak"></div>
                        <div class="stat-label">Streak</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-number" id="bestStreak"></div>
                        <div class="stat-label">Best streak</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-number" id="altSolutions"></div>
                        <div class="stat-label">Alt solutions</div>
                    </div>
                </div>
            </section>

            <p class="status-message" id="dashboardStatus" role="status" aria-live="polite"></p>
            <button id="resetSettings" class="secondary-button" type="button">Settings</button>
        </main>
    `;

    document.getElementById("githubUsername").textContent = settings.githubUsername;
    document.getElementById("githubRepo").textContent = settings.githubRepo;
    document.getElementById("solvedCount").textContent = displayCount(settings.solvedCount);
    document.getElementById("currentStreak").textContent = displayCount(settings.currentStreak);
    document.getElementById("bestStreak").textContent = displayCount(settings.bestStreak);
    document.getElementById("altSolutions").textContent = displayCount(settings.altSolutions);

    document.getElementById("openRepo").addEventListener("click", async () => {
        const url = `https://github.com/${encodeURIComponent(settings.githubUsername)}/${encodeURIComponent(settings.githubRepo)}`;
        try {
            await chrome.tabs.create({ url });
        } catch (error) {
            console.error("Unable to open the GitHub repository:", error);
            const status = document.getElementById("dashboardStatus");
            status.textContent = "Could not open the repository. Please try again.";
            status.classList.add("error-message");
        }
    });

    document.getElementById("resetSettings").addEventListener("click", () => {
        showSettings(settings, true);
    });
}

function displayCount(value) {
    const count = Number(value);
    return Number.isSafeInteger(count) && count >= 0 ? String(count) : "0";
}

function showStorageError() {
    document.body.innerHTML = `
        <main class="popup-shell">
            <header class="popup-header">
                <img src="assets/image.png" alt="" class="brand-icon">
                <div>
                    <h1>CVCorpHub</h1>
                    <p class="error-message" role="alert">Could not load extension settings. Reload the extension and try again.</p>
                </div>
            </header>
        </main>
    `;
}
