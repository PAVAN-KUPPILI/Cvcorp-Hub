console.log("CVCorpHub Loaded 🚀");

function getCode() {

    try {

        const models =
            window.monaco?.editor?.getModels();

        if (
            models &&
            models.length > 0
        ) {

            return models[0].getValue();

        }

    } catch (error) {

        console.error(
            "Monaco extraction failed:",
            error
        );

    }

    return "Code Not Found";

}

function getProblemId() {

    return window.location.pathname
        .split("/")[2];
}

function getTitle() {

    const titles =
        [...document.querySelectorAll("h2")]
        .map(el => el.innerText.trim());

    return titles.find(
        title => title !== "You solved it!"
    ) || "Unknown Problem";
}

function showSyncCard(title, result) {
    const oldCard =
        document.getElementById(
            "cvcorphub-card"
        );

    if (oldCard) {
        oldCard.remove();
    }

    const card =
        document.createElement("div");

    card.id = "cvcorphub-card";

    const shadow = card.attachShadow({ mode: "open" });
    shadow.innerHTML = `
        <style>
            :host {
                position: fixed;
                top: 20px;
                right: 20px;
                z-index: 2147483647;
                width: min(360px, calc(100vw - 32px));
                color: #f4f4f5;
                font-family: "Segoe UI", "Segoe UI Emoji", "Apple Color Emoji",
                    "Noto Color Emoji", Arial, sans-serif;
            }

            * {
                box-sizing: border-box;
            }

            .card {
    padding: 22px;

    border-radius: 22px;

    background:
        linear-gradient(
            180deg,
            #121316,
            #0d0d10
        );

    border:
        1px solid rgba(
            255,
            255,
            255,
            .08
        );

    box-shadow:
        0 20px 60px rgba(
            0,
            0,
            0,
            .50
        );
}

            h2 {
                display: flex;
                align-items: center;
                gap: 9px;
                margin: 0 0 18px;
                color: #ff5968;
                font-size: 17px;
                line-height: 1.35;
            }

            .emoji {
                flex: 0 0 auto;
                font-family: "Segoe UI Emoji", "Apple Color Emoji",
                    "Noto Color Emoji", sans-serif;
                font-size: 20px;
            }

            .label {
                margin: 0 0 5px;
                color: #a1a1aa;
                font-size: 11px;
                font-weight: 700;
                letter-spacing: 0.6px;
                text-transform: uppercase;
            }

            .problem-title {
                margin: 0;
                overflow-wrap: anywhere;
                color: #fafafa;
                font-size: 14px;
                line-height: 1.5;
            }

            .divider {
                height: 1px;
                margin: 16px 0;
                border: 0;
                background: #303034;
            }

            .status {
                display: flex;
                align-items: center;
                gap: 9px;
                margin: 10px 0;
                color: #dedee2;
                font-size: 13px;
            }
                .badge {

    display: inline-block;

    margin-top: 10px;

    padding: 6px 12px;

    border-radius: 999px;

    background: rgba(
        34,
        197,
        94,
        0.18
    );

    border: 1px solid rgba(
        34,
        197,
        94,
        0.25
    );

    color: #86efac;

    font-size: 11px;

    font-weight: 700;

    letter-spacing: .6px;

}
            .badge.error {
    background: rgba(244, 63, 94, 0.16);
    border-color: rgba(244, 63, 94, 0.3);
    color: #fda4af;
            }
            .countdown {
                margin: 16px 0 0;
                color: #a1a1aa;
                font-size: 12px;
            }
        </style>
        <section class="card" role="status" aria-live="polite">

    <h2>
        <span class="emoji" aria-hidden="true">
            ✅
        </span>
        Repository Updated
    </h2>

    <p class="label">
        Problem
    </p>

    <p class="problem-title"></p>

    <div class="badge">
        SUCCESSFULLY SYNCED
    </div>

    <hr class="divider">

    <p class="status">
        <span class="emoji" aria-hidden="true">
            📂
        </span>
        Successfully Synced To GitHub
    </p>

    <p class="status">
        <span class="emoji" aria-hidden="true">
            🔥
        </span>
        Coding Progress Secured
    </p>

    <p class="countdown" id="cv-countdown">
        Closing in 5s...
    </p>

</section>
    `;
    shadow.querySelector(".problem-title").textContent = title;
    const heading =
    shadow.querySelector("h2");

heading.innerHTML = `
    <span class="emoji">✅</span>
    ${
        result.ok
            ? (
                result.alreadySynced
                    ? "Already Synced"
                    : "Repository Updated"
            )
            : "GitHub Sync Failed"
    }
`;
    const badge = shadow.querySelector(".badge");
    badge.textContent = result.ok
        ? (result.alreadySynced ? "ALREADY SYNCED" : "SUCCESSFULLY SYNCED")
        : "SYNC FAILED";
    badge.classList.toggle("error", !result.ok);
    const statusLines = shadow.querySelectorAll(".status");
    statusLines[0].textContent = result.ok
        ? (result.alreadySynced ? "Solution already exists in GitHub" : "Successfully synced to GitHub")
        : "Could not sync this solution";
    statusLines[1].textContent = result.ok
        ? "Coding progress secured"
        : result.error || "An unexpected upload error occurred.";
    document.body.appendChild(card);
    let seconds = 5;

    const timer =
        setInterval(() => {

            seconds--;

            const countdown =
                shadow.getElementById(
                    "cv-countdown"
                );

            if (countdown) {

                countdown.innerText =
                    `Closing in ${seconds}s...`;

            }

            if (seconds <= 0) {

                clearInterval(timer);

                card.remove();

            }

        }, 1000);

}

let lastCapturedProblem = null;
function checkSolved() {
    const text =
        document.body?.innerText || "";

   const currentProblem =
    getProblemId();

if (
    text.includes("Submitted")
    &&
    currentProblem !== lastCapturedProblem
)
{


        console.log("✅ SOLVED DETECTED");
        lastCapturedProblem = currentProblem;
        console.log(
    "CODE LENGTH:",
    getCode().length
);

        const title = getTitle();
        const code = getCode();

        if (!code) {
            showSyncCard(title, {
                ok: false,
                error: "Could not read the solution from the code editor."
            });
            return;
        }

        chrome.runtime.sendMessage({
    action: "upload",
    title,
    problemId: getProblemId(),
    code
}).then((result) => {

    showSyncCard(title, result || {
        ok: false,
        error: "The extension did not return an upload result."
    });

}).catch((error) => {

    console.error(
        "SEND MESSAGE ERROR:",
        error
    );

    showSyncCard(title, {
        ok: false,
        error: error.message
    });

});
    }
}

const observer = new MutationObserver(checkSolved);

if (document.body) {
    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
    checkSolved();
}