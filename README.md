# hanluxq.github.io

韩璐的个人网站和求职工具，纯静态，无构建步骤。

## 目录

- `index.html` / `style.css` / `main.js`：主页，内容与简历一致；顶部导航有投递工作台入口
- `resume.pdf`：简历，更新时直接替换同名文件（源码在私有仓库 `resume`）
- `apply/`：投递工作台（`robots.txt` 已禁止搜索引擎收录）
- `tools/fetch_jobs.py`：从 32 个招聘渠道抓取社招岗位（大厂、AI 大模型、具身智能、自动驾驶、国企）；`tools/resume_sync.py`：同步私有简历仓库
- `resume.config.json`：主页公开哪个简历分支；`resume/branches.json`：各分支的提交信息和技能标签（自动生成）
- `tests/`：`python3 -m unittest discover -s tests`
- `aim-trainer/`：原首页的小游戏，首页不再链接

## 按方向投递

同一个主页，换链接会把对应经历排到最前：

- 高并发后台：<https://hanluxq.github.io/>
- 搜索召回：<https://hanluxq.github.io/?focus=search>
- AI 工程化：<https://hanluxq.github.io/?focus=ai>

## 投递工作台 <https://hanluxq.github.io/apply/>

数据只存在浏览器 localStorage，不上传。定期在“设置”里导出备份。

1. 推荐岗位：每天自动抓取社招岗位，按所选简历分支计算匹配度并排序，可按公司类型、方向、城市筛选，勾选后一键加入岗位池并生成材料。覆盖：
   - 大厂：字节、阿里、高德、蚂蚁、美团、百度、网易、小红书、小米
   - AI 大模型：月之暗面、阶跃星辰、DeepSeek、MiniMax、面壁智能、生数科技、零一万物、百川智能
   - 具身智能：智元机器人、宇树科技、银河通用、星海图、逐际动力、星动纪元、自变量机器人、帕西尼
   - 自动驾驶 / 智能车：Momenta、小马智行、蔚来、小鹏、理想
   - 国企：国聘（国资委主办，覆盖上百家央企国企和科研院所）、联通数字科技
2. BOSS 直聘 / 猎聘：不做后台抓取（反爬严、封号风险）。在工作台“岗位池 → 从 BOSS / 猎聘收藏”把书签按钮拖到书签栏，浏览时点一下就把岗位收进来（源码 `apply/bookmarklet.js`）
3. 岗位池：没有公开接口的公司从公司库添加；HR 邮箱、内推可以批量导入
4. 批量投递：勾选岗位一次生成全部材料。邮件按 JD 挑最相关的 3 条经历；BOSS / 猎聘生成打招呼语（需手动发送）；官网附填表资料卡和针对岗位的自我介绍
5. 邮件批量发送：导出 `outbox-日期.json`，用 `apply/send_mail.py` 发送（只依赖 Python 标准库）
6. 跟进：投出满 N 天没进展会提醒，可复制跟进消息；面试时间按日期排序

### 发送邮件

```bash
# 第一次：把 QQ 邮箱的 SMTP 授权码存进钥匙串（不是登录密码）
security add-generic-password -s jobhunt-smtp -a 935088241@qq.com -w

python3 apply/send_mail.py ~/Downloads/outbox-20261230.json          # 预览
python3 apply/send_mail.py ~/Downloads/outbox-20261230.json --test   # 发一封给自己
python3 apply/send_mail.py ~/Downloads/outbox-20261230.json --send   # 正式发送
```

默认每封间隔约 40 秒、每天最多 30 封，简历 PDF 自动作为附件。结果写到同目录的 `sent-log.json`，重跑会跳过已发送的；把它导入工作台“跟进 → 导入发送结果”即可更新状态。

## 自动任务（GitHub Actions）

| 工作流 | 频率 | 做什么 |
| --- | --- | --- |
| 抓取岗位 `jobs.yml` | 每天 8:07 | 抓取后强推到 `jobs-data` 分支（只留最新一份）。某家失败时沿用上次数据 |
| 同步简历 `resume.yml` | 每 6 小时 | 从私有仓库 `hanluxq/resume` 取 `resume.config.json` 指定分支的 PDF，更新主页简历和 `resume/branches.json` |

调整抓取：改 `apply/jobs.config.json`（关键词、公司开关、过滤正则、每家上限）。如果海外服务器被某些官网拦截，在本机运行 `sh tools/publish_jobs.sh`。

### 简历同步

简历仓库是私有的，Actions 通过只读部署密钥读取，需要配置一次：

```bash
ssh-keygen -t ed25519 -N '' -C resume-sync -f /tmp/resume_key
gh repo deploy-key add /tmp/resume_key.pub -R hanluxq/resume -t 'hanluxq.github.io 只读'
gh secret set RESUME_DEPLOY_KEY -R hanluxq/hanluxq.github.io < /tmp/resume_key
rm /tmp/resume_key /tmp/resume_key.pub
```

切换主页公开的简历分支：`gh workflow run resume.yml -R hanluxq/hanluxq.github.io -f branch=分支名`，或在 Actions 页面手动运行。工作台“设置 → 简历”里选的分支只影响匹配度计算和邮件附件，不改主页。

## 本地预览

```bash
python3 tools/fetch_jobs.py        # 生成 apply/jobs.json，本地预览时工作台优先读它
python3 -m http.server 8000
```