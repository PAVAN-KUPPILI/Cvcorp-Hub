console.log("Background Worker Loaded");

function normalizeCode(code) {
    return code
        .replace(/\r\n/g, "\n")
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
        .join("\n");
}

function encodeGitHubPath(path) {
    return path.split("/").map(encodeURIComponent).join("/");
}

function decodeGitHubContent(content) {
    const binary = atob(content.replace(/\s/g, ""));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}

async function getRepositoryFile(url, headers) {
    const response = await fetch(url, { headers });
    if (response.status === 404) {
        return null;
    }

    if (!response.ok) {
        const details = (await response.text()).slice(0, 500);
        throw new Error(`GitHub lookup failed (${response.status}): ${details}`);
    }

    return response.json();
}

async function uploadSolution(message) {
    if (
        typeof message.title !== "string" ||
        typeof message.code !== "string" ||
        !message.code.trim()
    ) {
        throw new Error("The problem title or editor code could not be read.");
    }

    const settings = await chrome.storage.local.get([
        "githubUsername",
        "githubRepo",
        "githubToken"
    ]);
    const username = settings.githubUsername?.trim();
    const repo = settings.githubRepo?.trim();
    const token = settings.githubToken?.trim();

    if (!username || !repo || !token) {
        throw new Error("Configure your GitHub username, repository, and token in the extension popup.");
    }

    const safeTitle = message.title
        .replace(/[<>:"/\\|?*]/g, "")
        .trim() || "Untitled Solution";
    const repositoryUrl =
        `https://api.github.com/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo)}/contents/`;
    const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json"
    };
    const newCode = normalizeCode(message.code);
    let filePath = `Python/${safeTitle}.py`;
    let existing = await getRepositoryFile(
        `${repositoryUrl}${encodeGitHubPath(filePath)}`,
        headers
    );

    if (existing) {
        if (
            typeof existing.content === "string" &&
            normalizeCode(decodeGitHubContent(existing.content)) === newCode
        ) {
            return { ok: true, alreadySynced: true, filePath };
        }

        for (let alt = 1; ; alt++) {
            filePath = `Python/${safeTitle} (Alt ${alt}).py`;
            existing = await getRepositoryFile(
                `${repositoryUrl}${encodeGitHubPath(filePath)}`,
                headers
            );

            if (!existing) {
                break;
            }

            if (
                typeof existing.content === "string" &&
                normalizeCode(decodeGitHubContent(existing.content)) === newCode
            ) {
                return { ok: true, alreadySynced: true, filePath };
            }
        }
    }

    const response = await fetch(
        `${repositoryUrl}${encodeGitHubPath(filePath)}`,
        {
            method: "PUT",
            headers: {
                ...headers,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message: `Solved ${message.title}`,
                content: btoa(
                    Array.from(
                        new TextEncoder().encode(message.code),
                        (byte) => String.fromCharCode(byte)
                    ).join("")
                )
            })
        }
    );

    if (!response.ok) {
        const details = (await response.text()).slice(0, 500);
        throw new Error(`GitHub upload failed (${response.status}): ${details}`);
    }

   const current = await chrome.storage.local.get([
    "solvedCount",
    "currentStreak",
    "bestStreak",
    "lastSolvedDate",
    "altSolutions"
]);

const previousCount = Number(current.solvedCount);

const solvedCount =
    Number.isSafeInteger(previousCount) &&
    previousCount >= 0
        ? previousCount + 1
        : 1;

/* ---------------- STREAK LOGIC ---------------- */

const today =
    new Date()
        .toISOString()
        .split("T")[0];

let currentStreak =
    Number(current.currentStreak) || 0;

let bestStreak =
    Number(current.bestStreak) || 0;

const lastSolvedDate =
    current.lastSolvedDate;

if (!lastSolvedDate) {

    currentStreak = 1;

}
else {

    const oneDay =
        24 * 60 * 60 * 1000;

    const diffDays =
        Math.floor(
            (
                new Date(today) -
                new Date(lastSolvedDate)
            ) / oneDay
        );

    if (diffDays === 1) {

        currentStreak++;

    }
    else if (diffDays > 1) {

        currentStreak = 1;

    }

}

/* update best streak */

bestStreak =
    Math.max(
        bestStreak,
        currentStreak
    );

/* ---------------- ALT SOLUTION COUNT ---------------- */

let altSolutions =
    Number(current.altSolutions) || 0;

if (
    filePath.includes("(Alt ")
) {

    altSolutions++;

}

/* ---------------- SAVE EVERYTHING ---------------- */

await chrome.storage.local.set({

    solvedCount,

    currentStreak,

    bestStreak,

    lastSolvedDate: today,

    altSolutions

});

return {
    ok: true,
    alreadySynced: false,
    filePath
};
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.action !== "upload") {
        return false;
    }

    if (sender.url) {
        try {
            if (new URL(sender.url).origin !== "https://portal.cvcorp.in") {
                sendResponse({ ok: false, error: "Uploads are only supported on portal.cvcorp.in." });
                return false;
            }
        } catch {
            sendResponse({ ok: false, error: "The upload request did not come from a valid page." });
            return false;
        }
    }

    uploadSolution(message)
        .then(sendResponse)
        .catch((error) => {
            console.error("UPLOAD ERROR:", error);
            sendResponse({
                ok: false,
                error: error instanceof Error ? error.message : "An unexpected upload error occurred."
            });
        });

    return true;
});
