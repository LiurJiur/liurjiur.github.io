// Only stable traits belong here. Each chapter supplies its own evidence-backed updates.
const residents = {
  桂花: ["三花猫妈妈", "一家子的日程都在她的便签上。她总会先确认小家伙们是否平安。"],
  小酒: ["黄眼睛的黑猫弟弟", "一身肌肉，精力旺盛。讲起好玩的事，两只爪子也要跟着比画。"],
  铁胆: ["银渐层表哥", "爱吃，嘴硬。名字威风，打起哈欠来比谁都响。"],
  小流儿: ["蓝黄异瞳的白猫姐姐", "爱整理、会观察。安静下来的时候，常常已经想到了下一步。"],
  糖心: ["琥珀眼睛的金渐层表妹", "说话又快又直，遇到不公平的事，总是第一个站出来。"],
  松花: ["长毛狸花表弟", "怕冷又贪睡。叫醒他以后，要多等几秒才听得到回答。"],
  胡椒爷爷: ["灰猫长辈", "喜欢找个角落打盹。记事的时候，他会先学一遍听到的声音。"],
  小扫: ["家庭扫地机器人", "圆圆的机身上亮着一圈绿灯。跟它说谢谢，它会开始第二遍清扫。"],
  66: ["布偶猫邻居弟弟", "蓬松的大尾巴，深色的耳尖。在自己家里，他最喜欢当指挥。"],
  屁屁: ["蓝灰长毛大姐", "做事讲究规矩，说话习惯用“听我的”开头。"],
  臭臭: ["穿白衬衫的淡三花", "吃饭要摸摸，出门又一点都不肯示弱。"],
  香香: ["银渐层小妹妹", "一双大前爪，走路却轻轻的。耐心等一等，她总能想起些别人没注意的细节。"],
};

export const residentName = (name) => name === "小酒儿" ? "小酒" : name;

export function profile(name, ...observations) {
  const [role, detail] = residents[residentName(name)];
  return { name, role, detail, observations: observations.map(([record, text]) => ({ record, text })) };
}
