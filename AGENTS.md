# Quiet Garden (`e:\antig\personal-site`) 工作区规则

## 网站修改后自动同步上线

凡在本仓库完成任何线上网站改动（`index.html`、`pavilion.html`、`styles/`、`scripts/`、`data/`、`assets/`、`README.md`、`.github/` 等），**验证无误后默认自动执行提交与同步推送**，无需每次再问用户：

1. **先校验**：所有改动的 `.js` 通过 `node --check`，视觉/交互改动完成基本核验，无控制台报错与 `file://` 离线兼容破坏（严禁在 `scripts/*.js` 中引入顶层 ES Module `import/export`）。
2. **精准暂存**：仅暂存本次改动涉及的线上文件（严禁盲目 `git add .` 上传本地参考图、压缩包或临时草稿；若单次推送体积 > 20 MB，先向用户确认）。
3. **清晰提交并双远端快进推送**：
   - `git push pages main`（线上站点 `allenxieyt-ops.github.io`，触发 GitHub Pages 自动部署）
   - `git push origin main`（主仓库 `quiet-garden`）
   - 严禁 `--force` 强推；若远端有分叉导致快进失败，先停下说明并请用户确认。
4. **回执汇报**：推送后可用 `gh run list -R allenxieyt-ops/allenxieyt-ops.github.io -L 1` 核验 GitHub Pages 部署完成，并在回复中简要给出 commit hash、改动文件范围与双远端推送结果。

> 仅在用户明确要求「先不推 / 仅本地预览」或处于只读 `/plan` 阶段时跳过自动推送。
