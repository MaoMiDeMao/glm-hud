---
name: glm-hud
description: Use when the user wants to set up, install, or configure GLM usage display in the Claude HUD status line, or when troubleshooting GLM HUD display issues
---

# GLM HUD

在 Claude HUD 状态栏中显示 GLM 模型的 5 小时/7 天 token 用量配额和 MCP 月度使用情况。

## 前提条件

- 使用 GLM 模型（通过 `ANTHROPIC_BASE_URL` 指向 `open.bigmodel.cn` 或 `api.z.ai`）
- 已安装 Claude HUD
- 已设置 `ANTHROPIC_AUTH_TOKEN` 和 `ANTHROPIC_BASE_URL` 环境变量

## 安装

```bash
# 克隆到 skills 目录
git clone https://github.com/MaoMiDeMao/glm-hud ~/.claude/skills/glm-hud
chmod +x ~/.claude/skills/glm-hud/glm-usage-cache.mjs
chmod +x ~/.claude/skills/glm-hud/hud-with-glm.sh
```

在 `~/.claude/settings.json` 中配置：

### statusLine

```json
{
  "statusLine": {
    "type": "command",
    "command": "bash ~/.claude/skills/glm-hud/hud-with-glm.sh"
  }
}
```

### 权限白名单

在 `permissions.allow` 中添加：

```
Bash(node ~/.claude/skills/glm-hud/glm-usage-cache.mjs)
```

### 定时刷新

在 Claude Code 会话中运行：

```
/cron */5 * * * * "Run the GLM usage cache script: node ~/.claude/skills/glm-hud/glm-usage-cache.mjs"
```

## 显示效果

```
上下文 ████░░░░░░ 45% │ ⏱ 5m │ GLM 5h: █░░░░░░░░░ 8% | 7d: ████░░░░░░ 42% | MCP月: 4%
```

## 刷新机制

| 组件 | 频率 | 是否消耗 Token |
|------|------|---------------|
| GLM API 查询 | 每 5 分钟 | 否（HTTP 请求） |
| HUD 状态栏 | 随屏幕刷新 | 否（读本地缓存） |

## 故障排查

| 问题 | 解决方案 |
|------|----------|
| 不显示 GLM 数据 | `node ~/.claude/skills/glm-hud/glm-usage-cache.mjs` 检查输出 |
| 数据不更新 | 检查 `/tmp/glm-usage-hud.txt` 修改时间 |
| HUD 不显示 | 确认 `statusLine.command` 指向 wrapper 脚本 |
| API 报错 | 确认 `ANTHROPIC_AUTH_TOKEN` 和 `ANTHROPIC_BASE_URL` 已设置 |
