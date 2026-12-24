# screenshots/

本目录**不预置任何二进制图片**，仅作为脚本的截图输出位置。目录文件（本 README）用于让这个空目录在 git 中存在。

## 会产生什么

| 文件 | 由谁生成 | 内容 |
|------|---------|------|
| `wr-fix-after.png` | `tests/verify-wr-btn.js` | 周复盘页修复后一帧，「+ 新增本周」与「返回」同行右上对齐 |
| `hero-initial.png` / `hero-after-click.png` | `tests/legacy/test-hero.js` | hero 模块早期交互对比（点击前 / 点击后） |

```powershell
# 以周复盘按钮回归为例
$env:WB_ROOT = "D:\path\to\ai-workbench\www"
node tests/verify-wr-btn.js      # 结束后 screenshots/wr-fix-after.png 出现
```

## 为什么仓库里没有现成截图

归档时的那张手机截图包含真实界面数据（头像、昵称等），公开发布前只做脱敏再上传二进制又受发布通道限制。因此这里保留"可复现"这条路：脚本跑一次即可得到同视图的截图；如果你有已脱敏的成品图，直接放进本目录即可，路径与命名已与脚本对齐。
