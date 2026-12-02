/* 我的图。在 Site.start() 之前引入，并且要排在 app.js 后面。
 * 阅读器、卡片和接口都跟提示词板块共用，这里只把范围收成用户自己添加的图。
 */
if (typeof gallerySection !== "function") {
  throw new Error("我的图板块要在 app.js 之后引入");
}

Site.register(gallerySection({
  id: "mine",
  mark: "图",
  eyebrow: "自己的图片",
  title: "看自己的图，读提示词",
  navLabel: "我的图",
  summary: "只看自己添加的图片和提示词，译文可以改。",
  order: 15,
  scope: "own",
  foot: "自己添加的图片和修改写在这台机器的 data 目录。示例图不在这里。原文从图片元数据读取，中文由百度翻译生成，译文可以随时改。",
  emptyTitle: "还没有自己的图",
  emptyBody: "添加 PNG、JPEG 或 WebP。图片里的提示词会被读出来，译文可以改。",
}));
