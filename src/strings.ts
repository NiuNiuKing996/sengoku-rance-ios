// Copyright (c) 2024 Kichikuou <KichikuouChrome@gmail.com>
// Licensed under the MIT License. See the LICENSE file for details.

const dictionary_en = {
    copy_url_failed: 'Failed to copy the URL.',
    drag_and_drop_a_folder: 'Drag and drop a folder.',
    error_occurred: 'An error occurred.',
    file_write_error: 'Failed to write file.',
    installation_finished: 'Installation finished',
    no_game_data_in_zip: 'No game data found in the ZIP file.',
    not_a_zip_file: 'Please select a ZIP file.',
    no_game_installed: 'No game is installed.',
    no_save_data: 'No save data found yet. Please save in-game first.',
    not_savefiles_for: (gameName: string) => `Not save files for ${gameName}.`,
    restart_confirmation: 'Unsaved data will be lost.\nRestart the game?',
    reload_for_encoding: 'Encoding setting saved.\nReload the game now to apply?',
    save_exported: 'Save data exported as ZIP.',
    saves_imported: 'Save files imported.\nRestart the game?',
    system3x_game: 'This is a System3.x game. Please use Kichikuou on Web.',
    unsupported_browser: 'This browser is not supported. iOS/iPadOS 17 or later is required.',
    url_copied: 'URL copied. Paste it into Safari.',
};
type Dictionary = typeof dictionary_en;

const dictionary_zh: Dictionary = {
    copy_url_failed: '复制网址失败，请手动复制浏览器地址栏。',
    drag_and_drop_a_folder: '请拖放游戏文件夹。',
    error_occurred: '发生错误：',
    file_write_error: '写入文件失败。',
    installation_finished: '安装完成！点击下方按钮即可开始游戏。',
    no_game_data_in_zip: 'ZIP 压缩包内未找到游戏数据（未发现 System40.ini 或 AliceStart.ini）。',
    not_a_zip_file: '请选择 .zip 格式的压缩包文件。',
    no_game_installed: '尚未安装游戏，请先在首页导入《战国兰斯》ZIP 压缩包并添加到主屏幕。',
    no_save_data: '还没有找到存档文件，请先在游戏中保存一次进度。',
    not_savefiles_for: (gameName: string) => `该压缩包不是《${gameName}》的存档文件。`,
    restart_confirmation: '未保存的进度将会丢失。\n确定要重新启动游戏吗？',
    reload_for_encoding: '编码设置已保存。\n是否立即刷新页面以生效？（未保存的进度会丢失）',
    save_exported: '存档已导出为 ZIP，请妥善保存到「文件」或 iCloud。',
    saves_imported: '存档已成功导入！\n是否立即重启游戏以读取新存档？',
    system3x_game: '这是 System3.x 引擎的游戏，请使用 Kichikuou on Web。',
    unsupported_browser: '当前浏览器不支持，请使用 iOS/iPadOS 17 及以上版本的 Safari。',
    url_copied: '网址已复制，请打开 Safari 粘贴访问。',
};

const dictionary_ja: Dictionary = {
    copy_url_failed: 'URLをコピーできませんでした。',
    drag_and_drop_a_folder: 'フォルダーをドラッグ＆ドロップしてください。',
    error_occurred: 'エラーが発生しました。',
    file_write_error: 'ファイルの書き込みに失敗しました。',
    installation_finished: 'インストール完了',
    no_game_data_in_zip: 'ZIPファイルにゲームデータが見つかりません。',
    not_a_zip_file: 'ZIPファイルを選択してください。',
    no_game_installed: 'ゲームがインストールされていません。',
    no_save_data: 'セーブデータがまだありません。',
    not_savefiles_for: (gameName: string) => `${gameName} のセーブデータではありません。`,
    restart_confirmation: 'セーブされていないデータは失われます。\nゲームを再起動しますか？',
    reload_for_encoding: '文字コード設定を保存しました。\n今すぐ再読み込みして適用しますか？',
    save_exported: 'セーブデータをZIPで書き出しました。',
    saves_imported: 'セーブデータを取り込みました。\nゲームを再起動しますか？',
    system3x_game: 'System3.xのゲームです。鬼畜王 on Webをご利用ください。',
    unsupported_browser: 'このブラウザでは動作しません。iOS/iPadOS 17以上が必要です。',
    url_copied: 'URLをコピーしました。Safariに貼り付けてください。',
};

const dicts: { [language: string]: Dictionary } = {
    en: dictionary_en,
    zh: dictionary_zh,
    'zh-CN': dictionary_zh,
    ja: dictionary_ja,
};

function selectDictionary(): Dictionary {
    let lang = document.documentElement.getAttribute('lang');
    if (lang && dicts[lang])
        return dicts[lang];
    return dictionary_zh;
}
export const dictionary = selectDictionary();
