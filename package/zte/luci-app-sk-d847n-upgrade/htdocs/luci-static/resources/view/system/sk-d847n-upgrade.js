'use strict';
'require view';
'require fs';
'require ui';

const releases = 'https://github.com/sk-d847n/ZWRT-SK-D847N/releases';
const delay = ms => new Promise(resolve => window.setTimeout(resolve, ms));

async function run(...args) {
	const res = await fs.exec('/usr/libexec/sk-d847n-upgrade', args);
	if (res.code !== 0)
		throw new Error((res.stderr || res.stdout || '升级操作失败').trim());
	return (res.stdout || '').trim();
}

function showError(error) {
	ui.hideModal();
	ui.addNotification(null, E('pre', {}, [ document.createTextNode(error.message) ]), 'danger');
}

function version(tag) {
	const match = /^sk-d847n-(\d+)\.(\d+)$/.exec(tag);
	return match ? [ Number(match[1]), Number(match[2]) ] : [ 0, 0 ];
}

return view.extend({
	load() {
		return fs.trimmed('/usr/share/sk-d847n-release').then(tag => tag || '本地构建');
	},

	async check(current) {
		try {
			const info = JSON.parse(await run('check'));
			const [ build, attempt ] = version(info.tag);
			const [ local, retry ] = version(current);
			const available = build > local || (build === local && attempt > retry);
			const actions = [
				E('button', { 'class': 'btn', 'click': ui.hideModal }, '关闭')
			];
			if (available && L.hasViewPermission())
				actions.push(E('button', {
					'class': 'btn cbi-button-action important',
					'click': ui.createHandlerFn(this, 'download', info)
				}, '下载并校验'));

			ui.showModal(available ? '发现新固件' : '暂无新版本', [
				E('p', {}, [ '最新发布：', E('a', {
					'href': releases + '/tag/' + encodeURIComponent(info.tag),
					'target': '_blank', 'rel': 'noopener noreferrer'
				}, [ document.createTextNode(info.tag) ]), '（' + (info.size / 1048576).toFixed(1) + ' MiB）' ]),
				E('div', { 'class': 'button-row' }, actions)
			]);
		} catch (error) {
			showError(error);
		}
	},

	async download(info) {
		ui.showModal('下载并校验固件', [
			E('p', { 'class': 'spinning' }, '正在下载 SK-D847N 升级包并检查 SHA-256 和设备兼容性…')
		]);
		try {
			await run('download', info.sha256);
			for (let i = 0; i < 480; i++) {
				await delay(2000);
				const status = await run('status');
				if (status === 'pending')
					continue;
				if (status !== info.sha256)
					throw new Error('下载或校验失败，未写入闪存。请检查网络及剩余内存后重试。');

				const keep = E('input', { 'type': 'checkbox', 'checked': '' });
				ui.showModal('确认升级 SK-D847N', [
					E('p', {}, [ '即将安装 ', document.createTextNode(info.tag), ' 并重启设备。请先备份配置，升级期间切勿断电。' ]),
					E('p', {}, [ 'SHA-256：', E('code', { 'style': 'overflow-wrap:anywhere' }, [ document.createTextNode(status) ]) ]),
					E('p', {}, E('label', {}, [ keep, ' 保留当前配置（取消勾选将恢复默认设置）' ])),
					E('div', { 'class': 'button-row' }, [
						E('button', {
							'class': 'btn', 'click': () => run('cancel').then(ui.hideModal).catch(showError)
						}, '取消'),
						E('button', {
							'class': 'btn cbi-button-action important',
							'click': ui.createHandlerFn(this, 'install', status, keep)
						}, '确认刷入并重启')
					])
				]);
				return;
			}
			throw new Error('下载超时，请重新检查更新。');
		} catch (error) {
			showError(error);
		}
	},

	async install(hash, keep) {
		const preserve = keep.checked;
		ui.showModal('正在升级', [
			E('p', { 'class': 'spinning' }, '设备将自动重启。请勿断电或手动重启。')
		]);
		try {
			await run('install', hash, preserve ? 'keep' : 'reset');
			for (let i = 0; i < 60; i++) {
				await delay(2000);
				const error = await fs.read('/tmp/sysupgrade.err').catch(err => {
					if (err.name === 'NotFoundError')
						return '';
					return null;
				});
				if (error === null) {
					ui.awaitReconnect(preserve ? window.location.host : '192.168.1.1');
					return;
				}
				if (error)
					throw new Error(error);
			}
			throw new Error('尚未检测到重启，请勿断电或重复刷入。请检查系统升级日志。');
		} catch (error) {
			showError(error);
		}
	},

	render(current) {
		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, 'SK-D847N 在线升级'),
			E('div', { 'class': 'cbi-section' }, [
				E('p', {}, [ '当前版本：', document.createTextNode(current) ]),
				E('p', {}, [ '更新来源：', E('a', {
					'href': releases, 'target': '_blank', 'rel': 'noopener noreferrer'
				}, 'sk-d847n/ZWRT-SK-D847N') ]),
				E('button', {
					'class': 'btn cbi-button-action',
					'click': ui.createHandlerFn(this, 'check', current)
				}, '检查更新')
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
