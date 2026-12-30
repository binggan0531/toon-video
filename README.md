# toon-video

給 Claude Code 用的 skill：把報告、論文或概念做成有中文旁白和字幕的卡通動畫影片。

![範例畫面](demo.png)

## 安裝
```bash
git clone https://github.com/binggan0531/toon-video.git ~/.claude/skills/toon-video
```
也可以下載 ZIP，解壓縮後把資料夾改名為 `toon-video`，放到 `~/.claude/skills/`（Windows 是 `C:\Users\<你的帳號>\.claude\skills\`）。裝好後重新開啟 Claude Code。

需要先裝好：Node.js 20 以上、Python 3.10 以上、ffmpeg。建議安裝 Noto Sans TC 字型，沒有時會改用系統的中文字型。

## 使用
對 Claude 說「把這份報告做成動畫影片」，附上資料。你要負責的是：確認講稿、選旁白聲音並試聽、看樣片、截圖回報問題。

## 限制
- 只支援中文旁白和字幕，畫面固定 1920×1080、30 格。
- 畫風固定是這種卡通風格。新主題的道具要另外畫，通常要來回修幾輪。
- Claude 聽不到聲音，發音和語氣要自己聽。
- 在 Windows 11 上測試過；macOS 和 Linux 還沒有測試。

## 費用與授權
- 本 skill：MIT 授權。
- Remotion：個人、3 人以下公司和非營利組織免費，其他公司要買授權，見 https://www.remotion.dev/docs/license 。
- 旁白：可以自己錄音，或用語音合成服務，費用和出處標示依該服務的規定。

## 聯絡
- 問題回報、功能建議：請開 [issue](https://github.com/binggan0531/toon-video/issues)。
- 合作或授權洽詢（Business inquiries）：forai20001225@gmail.com
