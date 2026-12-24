# Share a script | 投稿

1. Make a folder `scripts/<id>/`. The id is lowercase letters, digits and dashes, such as `day-off`.
2. Put your script, a `script.json` and a `preview.png` (a screenshot of the result) in it.
3. Run `node tools/check.mjs --write` (Node.js 20 or later, nothing to install). It checks the folder and updates `index.json` and the README.
4. Open a pull request.

1. 新建文件夹 `scripts/<id>/`。id 用小写字母、数字和短横线，比如 `day-off`。
2. 放进你的脚本、`script.json` 和 `preview.png`（效果截图）。
3. 运行 `node tools/check.mjs --write`（Node.js 20 以上，不用装别的）。它会检查文件夹，并更新 `index.json` 和首页。
4. 提交 Pull Request（合并申请）。

## script.json

```json
{
  "version": "1.0.0",
  "name": { "en": "Day Off?", "zh": "明天上班吗" },
  "summary": { "en": "One sentence about what it does.", "zh": "一句话说明它做什么。" },
  "author": "your-github-name",
  "icon": "calendar",
  "color": "#2E9E6B",
  "main": "day-off.mjs",
  "kind": "widget",
  "minimumCove": "2.60",
  "permissions": [],
  "network": ["example.com"]
}
```

- `en` is required, `zh` is welcome. `icon` is an SF Symbol name.
- `kind`: `widget`, `script` or `app`.
- `permissions`: what the script asks iOS for: `calendar`, `reminders`, `contacts`, `photos`, `camera`, `microphone`, `speech`, `location`, `motion`, `health`, `bluetooth`, `notifications`.
- `network`: every server it talks to.

`en` 必填，最好也写 `zh`。`icon` 用 SF Symbol 的名字。`permissions` 写它会申请哪些系统权限，`network` 写它会连接哪些服务器，都要写全。

## Rules | 规则

- **Readable source only.** No minified, encoded or downloaded code. 只收看得懂的源码，不收压缩、加密的代码，也不能运行时再下载代码来执行。
- **No secrets.** Let people enter their own keys and keep them in the Keychain (`cove.data.keychain`). 不写密钥，让用户自己填，存进钥匙串。
- **Say what you send.** No tracking. Nothing leaves the device except what the script needs, to the servers in `network`. 不做跟踪，只把必要的内容发给 `network` 里写的服务器。
- **Your own work**, or work whose license allows it, with credit. 自己写的，或者许可证允许并注明出处的。
- **Fine for everyone.** Nothing harmful, illegal, adult or deceptive. 不收有害、违法、色情或骗人的内容。
- Everything here is under the [MIT license](LICENSE). 收录的内容都用 MIT 许可证。
