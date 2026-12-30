# hanluxq.github.io

韩璐的个人网站和求职工具，纯静态，无构建步骤。

## 目录

- `index.html` / `style.css` / `main.js`：主页。首屏路网可点击，路线由页面内的 A* 实时计算
- `resume.pdf`：简历，更新时直接替换同名文件（源码在私有仓库 `resume`）
- `apply/`：投递工作台（不对外链接，`robots.txt` 已禁止收录）
- `aim-trainer/`：鼠标定位训练游戏（原首页）

## 按方向投递

同一个主页，换链接会把对应经历排到最前：

- 高并发后台：<https://hanluxq.github.io/>
- 搜索召回：<https://hanluxq.github.io/?focus=search>
- AI 工程化：<https://hanluxq.github.io/?focus=ai>

## 投递工作台 <https://hanluxq.github.io/apply/>

数据只存在浏览器 localStorage，不上传。定期在“设置”里导出备份。

1. 岗位池：从公司库添加社招入口，或贴 JD 新建、从表格批量导入。贴入 JD 会显示匹配度和技能缺口
2. 批量投递：勾选岗位一次生成全部材料。邮件按 JD 挑最相关的 3 条经历；BOSS / 猎聘生成打招呼语（需手动发送）；官网附填表资料卡和针对岗位的自我介绍
3. 邮件批量发送：导出 `outbox-日期.json`，用 `apply/send_mail.py` 发送（只依赖 Python 标准库）
4. 跟进：投出满 N 天没进展会提醒，可复制跟进消息；面试时间按日期排序

### 发送邮件

```bash
# 第一次：把 QQ 邮箱的 SMTP 授权码存进钥匙串（不是登录密码）
security add-generic-password -s jobhunt-smtp -a 935088241@qq.com -w

python3 apply/send_mail.py ~/Downloads/outbox-20261230.json          # 预览
python3 apply/send_mail.py ~/Downloads/outbox-20261230.json --test   # 发一封给自己
python3 apply/send_mail.py ~/Downloads/outbox-20261230.json --send   # 正式发送
```

默认每封间隔约 40 秒、每天最多 30 封，简历 PDF 自动作为附件。结果写到同目录的 `sent-log.json`，重跑会跳过已发送的；把它导入工作台“跟进 → 导入发送结果”即可更新状态。

## 本地预览

```bash
python3 -m http.server 8000
```
