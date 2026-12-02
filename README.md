# 树木侦探

学会「如何阅读一棵树」的中文 Web 小程序：观察框架 + Pl@ntNet 图片识种 + 两阶段探案 + 「我的林地」种树奖励。

## 本地运行

```bash
npm install
npm run dev
```

默认 `http://127.0.0.1:5173/`。

## 真实识种

- 服务端路由：`POST /api/identify` → [Pl@ntNet](https://my.plantnet.org/)
- 密钥环境变量：`PLANTNET_API_KEY`（用 Cursor Apps Secrets / `bind-app-secrets` 配置，**勿写入仓库、勿贴到聊天**）
- 题目按识种结果对应的树种性状动态生成；终局选项来自识种候选

本地无密钥时可开 QA 回放（仅开发）：

```bash
TREE_DETECTIVE_QA_FIXTURE=1 npm run dev
```

## 脚本

```bash
npm run check:quiz   # 校验不同树种题目答案不同
```
