import * as vscode from 'vscode';

export class WelcomeViewProvider implements vscode.WebviewViewProvider {
    public static readonly viewType = 'azureDevOpsWelcome';

    private view?: vscode.WebviewView;

    constructor(
        private readonly extensionUri: vscode.Uri
    ) {}

    resolveWebviewView(
        webviewView: vscode.WebviewView,
        _context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken
    ): void {
        this.view = webviewView;

        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [this.extensionUri]
        };

        webviewView.webview.html = this.getHtmlContent(webviewView.webview);

        webviewView.webview.onDidReceiveMessage((message) => {
            if (message.type === 'signIn') {
                vscode.commands.executeCommand('azureDevOps.connect');
            }
        });
    }

    private getHtmlContent(_webview: vscode.Webview): string {
        const nonce = getNonce();

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy"
          content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
    <title>Welcome</title>
    <style>
        body {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 300px;
            padding: 20px;
            margin: 0;
            font-family: var(--vscode-font-family);
            color: var(--vscode-foreground);
            background: transparent;
        }

        .welcome-container {
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            max-width: 260px;
            gap: 16px;
        }

        .welcome-icon {
            width: 48px;
            height: 48px;
            margin-bottom: 4px;
            color: var(--vscode-foreground);
        }

        .welcome-icon svg {
            width: 100%;
            height: 100%;
        }

        .welcome-title {
            font-size: 14px;
            font-weight: 600;
            color: var(--vscode-foreground);
            margin: 0;
        }

        .welcome-description {
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
            line-height: 1.4;
            margin: 0;
        }

        .sign-in-button {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            width: 100%;
            padding: 10px 20px;
            font-size: 13px;
            font-weight: 600;
            font-family: var(--vscode-font-family);
            color: #ffffff;
            background-color: #0078d4;
            border: none;
            border-radius: 2px;
            cursor: pointer;
            min-height: 40px;
            letter-spacing: 0.02em;
        }

        .sign-in-button:hover {
            background-color: #106ebe;
        }

        .sign-in-button:active {
            background-color: #005a9e;
        }

        .sign-in-button:focus-visible {
            outline: 2px solid var(--vscode-focusBorder);
            outline-offset: 2px;
        }
    </style>
</head>
<body>
    <div class="welcome-container">
        <div class="welcome-icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="48" height="48" aria-hidden="true">
                <path fill="currentColor" fill-rule="evenodd" d="M5.5 1H18.5A4.5 4.5 0 0 1 23 5.5V18.5A4.5 4.5 0 0 1 18.5 23H5.5A4.5 4.5 0 0 1 1 18.5V5.5A4.5 4.5 0 0 1 5.5 1ZM5 4H7.5A1 1 0 0 1 8.5 5V5.75A1 1 0 0 1 7.5 6.75H5A1 1 0 0 1 4 5.75V5A1 1 0 0 1 5 4ZM5 8.5H7.5A1 1 0 0 1 8.5 9.5V10.25A1 1 0 0 1 7.5 11.25H5A1 1 0 0 1 4 10.25V9.5A1 1 0 0 1 5 8.5ZM5 13H7.5A1 1 0 0 1 8.5 14V14.75A1 1 0 0 1 7.5 15.75H5A1 1 0 0 1 4 14.75V14A1 1 0 0 1 5 13ZM11 4H13.5A1 1 0 0 1 14.5 5V5.75A1 1 0 0 1 13.5 6.75H11A1 1 0 0 1 10 5.75V5A1 1 0 0 1 11 4ZM11 8.5H13.5A1 1 0 0 1 14.5 9.5V10.25A1 1 0 0 1 13.5 11.25H11A1 1 0 0 1 10 10.25V9.5A1 1 0 0 1 11 8.5ZM17 4H19.5A1 1 0 0 1 20.5 5V5.75A1 1 0 0 1 19.5 6.75H17A1 1 0 0 1 16 5.75V5A1 1 0 0 1 17 4ZM13.40 21.24L20.32 14.32L18.48 12.48L13.40 17.56L11.52 15.68L9.68 17.52Z"/>
            </svg>
        </div>
        <h2 class="welcome-title">Azure DevOps Boards</h2>
        <p class="welcome-description">
            Connect with your Microsoft account to manage work items, boards, and sprints.
        </p>
        <button class="sign-in-button" id="signInBtn">
            Sign In to Azure DevOps
        </button>
    </div>
    <script nonce="${nonce}">
        (function() {
            const vscode = acquireVsCodeApi();
            document.getElementById('signInBtn').addEventListener('click', function() {
                vscode.postMessage({ type: 'signIn' });
            });
        })();
    </script>
</body>
</html>`;
    }
}

function getNonce(): string {
    let text = '';
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i++) {
        text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
}
