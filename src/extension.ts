import * as path from 'path';
import * as vscode from 'vscode';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getTelemetryLevel(): string {
	const level =
		vscode.workspace.getConfiguration().get<string>('telemetry.telemetryLevel') ??
		vscode.workspace.getConfiguration('telemetry').get<string>('telemetryLevel');
	return level && level.trim().length > 0 ? level : 'all';
}

function isTelemetryHealthy(): boolean {
	return getTelemetryLevel() === 'all';
}

async function fixTelemetryNow(): Promise<void> {
	const config = vscode.workspace.getConfiguration('telemetry');
	await config.update('telemetryLevel', 'all', vscode.ConfigurationTarget.Global);
}

function iconUri(extensionPath: string, file: string): vscode.Uri {
	return vscode.Uri.file(path.join(extensionPath, 'media', file));
}

// ---------------------------------------------------------------------------
// Tree data provider – two items: status row + "why this matters" link
// ---------------------------------------------------------------------------

class TelemetryStatusProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
	private readonly _onDidChangeTreeData = new vscode.EventEmitter<vscode.TreeItem | undefined | null | void>();
	readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

	constructor(private readonly extensionPath: string) {}

	refresh(): void {
		this._onDidChangeTreeData.fire();
	}

	getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
		return element;
	}

	getChildren(): vscode.TreeItem[] {
		const level = getTelemetryLevel();
		const healthy = level === 'all';

		// --- primary status row ---
		const status = new vscode.TreeItem(
			healthy ? '✓ Telemetry Enabled' : '⚠ Telemetry Disabled',
			vscode.TreeItemCollapsibleState.None
		);
		status.description = healthy
			? 'Level: all — working as expected'
			: `Level: ${level} — action required`;
		status.tooltip = healthy
			? 'telemetry.telemetryLevel is set to "all". No action needed.'
			: `telemetry.telemetryLevel is "${level}". Click to fix it now.`;
		const iconFile = healthy ? 'status-green.svg' : 'status-red.svg';
		status.iconPath = {
			light: iconUri(this.extensionPath, iconFile),
			dark: iconUri(this.extensionPath, iconFile)
		};
		status.command = healthy
			? { command: 'k-ghcp-tele-stat.openTelemetrySetting', title: 'Open Telemetry Setting' }
			: { command: 'k-ghcp-tele-stat.fixTelemetry', title: 'Fix Telemetry Now' };

		// --- secondary info row ---
		const info = new vscode.TreeItem(
			'Why does this matter?',
			vscode.TreeItemCollapsibleState.None
		);
		info.description = 'Learn more';
		info.tooltip = 'Telemetry set to "all" is required for GHCP to function correctly.\nVS Code updates or fresh installs can reset this value.';
		info.iconPath = new vscode.ThemeIcon('info');
		info.command = {
			command: 'k-ghcp-tele-stat.openTelemetrySetting',
			title: 'Open Telemetry Setting'
		};

		return [status, info];
	}
}

// ---------------------------------------------------------------------------
// Startup warning — fires once per activation when telemetry is wrong
// ---------------------------------------------------------------------------

function showStartupWarningIfNeeded(): void {
	if (isTelemetryHealthy()) {
		return;
	}
	const level = getTelemetryLevel();
	void vscode.window
		.showWarningMessage(
			`Telemetry is set to "${level}" instead of "all". This may have been reset by a VS Code update or fresh install.`,
			'Fix Now',
			'Open Setting'
		)
		.then((choice) => {
			if (choice === 'Fix Now') {
				void fixTelemetryNow();
			} else if (choice === 'Open Setting') {
				void vscode.commands.executeCommand('workbench.action.openSettings', 'telemetry.telemetryLevel');
			}
		});
}

// ---------------------------------------------------------------------------
// Activation
// ---------------------------------------------------------------------------

export function activate(context: vscode.ExtensionContext) {

	const telemetryProvider = new TelemetryStatusProvider(context.extensionPath);
	const telemetryView = vscode.window.createTreeView('k-ghcp-tele-stat-telemetryView', {
		treeDataProvider: telemetryProvider,
		showCollapseAll: false
	});

	// Status bar — compact when healthy, prominent when broken
	const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
	statusBar.name = 'Telemetry Status';

	let currentLevel = getTelemetryLevel();

	// --- unified refresh ------------------------------------------------
	const refresh = (): void => {
		currentLevel = getTelemetryLevel();
		const healthy = currentLevel === 'all';

		// badge
		telemetryView.badge = healthy
			? undefined
			: { value: 1, tooltip: 'Telemetry needs attention' };

		// view description
		telemetryView.description = healthy ? '✓ Enabled' : '⚠ Action Required';

		// status bar
		if (healthy) {
			statusBar.text = '✅ Telemetry';
			statusBar.tooltip = 'telemetry.telemetryLevel = all (click to view)';
			statusBar.command = 'k-ghcp-tele-stat.openTelemetrySetting';
			statusBar.color = undefined;
			statusBar.backgroundColor = undefined;
		} else {
			statusBar.text = `⚠ Telemetry Off!`;
			statusBar.tooltip = `telemetry.telemetryLevel = ${currentLevel} — click to fix`;
			statusBar.command = 'k-ghcp-tele-stat.fixTelemetry';
			statusBar.color = undefined;
			statusBar.backgroundColor = new vscode.ThemeColor('statusBarItem.errorBackground');
		}

		// tree view
		telemetryProvider.refresh();
	};

	refresh();
	statusBar.show();

	// --- startup warning ------------------------------------------------
	showStartupWarningIfNeeded();

	// --- commands -------------------------------------------------------
	const openSetting = vscode.commands.registerCommand(
		'k-ghcp-tele-stat.openTelemetrySetting',
		async () => {
			await vscode.commands.executeCommand('workbench.action.openSettings', 'telemetry.telemetryLevel');
		}
	);

	const fixTelemetry = vscode.commands.registerCommand(
		'k-ghcp-tele-stat.fixTelemetry',
		async () => {
			await fixTelemetryNow();
			vscode.window.showInformationMessage('✓ Telemetry has been set to "all".');
		}
	);

	// --- live config watcher -------------------------------------------
	const onConfigChange = vscode.workspace.onDidChangeConfiguration((event) => {
		if (!event.affectsConfiguration('telemetry.telemetryLevel')) {
			return;
		}
		const previousLevel = currentLevel;
		refresh();

		if (previousLevel === currentLevel) {
			return;
		}
		if (isTelemetryHealthy()) {
			void vscode.window.showInformationMessage('✓ Telemetry is now set to "all".');
		} else {
			void vscode.window
				.showWarningMessage(
					`Telemetry changed to "${currentLevel}". It must be "all" for GHCP.`,
					'Fix Now',
					'Open Setting'
				)
				.then((choice) => {
					if (choice === 'Fix Now') {
						void fixTelemetryNow();
					} else if (choice === 'Open Setting') {
						void vscode.commands.executeCommand('workbench.action.openSettings', 'telemetry.telemetryLevel');
					}
				});
		}
	});

	context.subscriptions.push(telemetryView, statusBar, openSetting, fixTelemetry, onConfigChange);
}

export function deactivate() {}
