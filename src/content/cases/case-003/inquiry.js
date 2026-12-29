export const interviews = [
  {
    id: "TEST-03", witness: "香香", source: "TEST-02", evidence: "REC-03", relation: "印证",
    quote: "我的大前爪踩到湿泥，我本来想说我去拿了湿巾……",
    prompt: "先让香香说完。哪条记录能把她从盆旁一直追踪到湿巾盒？",
    lead: "检查喷嚏时间、湿巾盒和前后爪组合。别忘了把被打乱的足迹卡拼起来。",
    wrong: "那时候我一直在打喷嚏……要看走到了哪儿，能查到盒子打开的时刻吗？",
    reply: "对，就是我打开的。谢谢你等我讲完。现在已经不痒了，我把走过的路画给你。",
    finding: "香香说去拿湿巾。压力记录从阳台一路移向屋内，随后是她打开盒子的时间。",
  },
  {
    id: "TEST-05", witness: "臭臭", source: "TEST-04", evidence: "FILE-05", relation: "关联",
    quote: "我穿着白衬衫在饭垫吃东西，外面突然掠过猫一样的晃动影子。",
    prompt: "哪件物证能把臭臭的衣服和外门的锁直接联系起来？",
    lead: "查饭垫记录和白色纤维，再从阳台外门调出锁的缓存。",
    wrong: "那也不一定是我呀！嗯？你为什么盯着我的衣摆看？",
    reply: "……是勾破了一点。我想追上那个影子！不过我可没往家里带陌生猫。",
    finding: "破口边缘与锁舌吻合，锁内还有与衬衫相同的棉纤维。门开向哪边，要查锁的受力。",
  },
  {
    id: "TEST-10", witness: "屁屁", source: "TEST-09", evidence: "FILE-08", relation: "矛盾",
    quote: "也没人故意擦地——我不过让现场恢复原样。",
    prompt: "什么物证留下了拖擦痕迹，同时还缠着蓝灰色长毛？",
    lead: "比较警报前后的痕迹，查看吸水垫，再查是谁安排了阳台的新布置。",
    wrong: "我说的可是地面。把锁扣好和擦过地能是一回事吗？",
    reply: "那根毛怎么也没擦掉啊……我只想赶快收拾好。还有，是我打断了香香，她说得对。",
    finding: "屁屁否认有人擦地，吸水垫却有拖擦残留和她的蓝灰色长毛。时间要再和快照核对。",
  },
];

export const proof = {
  id: "FACT-01", left: "FILE-02", right: "REC-01", relation: "印证",
  title: "院外还是盆边",
  prompt: "一份材料比较泥土颗粒，另一份检查院门和围栏。它们对“泥脚印来自院外”这个猜想的判断是否一致？",
  lead: "查彩色陶粒和封闭小院，别只看系统划出的体型。",
  finding: "泥样匹配盆土，围栏也没有穿越记录。两者都不支持院外来客的猜想。",
};

// These optional pairs reward free exploration without changing the main case gates.
export const connections = [
  { left: "FILE-01", right: "FILE-03", relation: "印证", finding: "警报只用了最大前爪宽度，没有比对个体，和模型说明一致。" },
  { left: "REC-01", right: "FILE-06", relation: "印证", finding: "镜头和围栏记录指向同一块银色防雨布，围栏没有生物穿越。" },
  { left: "TEST-02", right: "REC-02", relation: "印证", finding: "香香提到草屑和喷嚏，颗粒物升高后正好录到连续三次喷嚏。" },
  { left: "TEST-07", right: "REC-06", relation: "矛盾", finding: "屁屁说盆一直在原位，托盘却记录到 15:54 整体离地，随后在外门旁落下。" },
  { left: "TEST-06", right: "FILE-07", relation: "印证", finding: "托盘边的黑毛与稳定负重步态，支持小酒儿确实搬过盆的说法。" },
  { left: "REC-06", right: "REC-08", relation: "印证", finding: "16:32:08，托盘偏载突变和风速峰值重合。应当分开看搬盆和倒盆。" },
  { left: "REC-04", right: "REC-05", relation: "关联", finding: "离开饭垫和外门开启相隔四秒。还要用衣服和锁口的物证确认是谁跑过去。" },
  { left: "TEST-09", right: "REC-09", relation: "印证", finding: "屁屁说重新扣过锁。锁扣在警报之前的 16:35:18 确实从内侧重新扣合。" },
  { left: "FILE-08", right: "FILE-09", relation: "印证", finding: "吸水垫的拖擦方向与压力膜上消失的两枚足迹位置重合。" },
].map((entry) => ({ ...entry, id: `PAIR:${entry.left}/${entry.right}` }));

export const memories = {
  "TEST-01": { witness: "小流儿", happy: "上次你分清了我的名字和我的行动。这次也试试，把系统的猜测和原始读数写在两边。", wary: "这次我只说自己看到的，没查清楚的先别写进家庭记录。" },
  "TEST-06": { witness: "小酒儿", happy: "我猜你又要查爪子。这回我有准备，你看托盘的受力记录，我可没推它！", wary: "等等，先听完。说我力气大没错，可不能一有动静就都算我的。" },
};
