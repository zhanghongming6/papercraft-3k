export type CampaignEventId =
  | 'baima'
  | 'xuyou'
  | 'wuchao'
  | 'chibi_arrows'
  | 'chibi_wind'
  | 'chibi_fire'
  | 'yiling_camp'
  | 'yiling_heat'
  | 'yiling_fire';

export type StorySpeakerId =
  | 'caocao'
  | 'xuyou'
  | 'guojia'
  | 'zhouyu'
  | 'zhugeliang'
  | 'liubei'
  | 'luxun';

export type StoryDioramaId =
  | CampaignEventId
  | 'guandu_intro'
  | 'chibi_intro'
  | 'yiling_intro'
  | 'victory'
  | 'defeat';

export interface CampaignEventChoiceTag {
  text: string;
  tone: 'cost' | 'gain' | 'buff' | 'danger';
}

export interface CampaignEventChoice {
  id: string;
  label: string;
  desc: string;
  tags?: CampaignEventChoiceTag[];
}

export interface CampaignEventModalData {
  id: CampaignEventId;
  title: string;
  subtitle: string;
  body: string;
  choices: CampaignEventChoice[];
  fireEffect?: boolean;
  speakerId?: StorySpeakerId;
  speakerName?: string;
  speakerTitle?: string;
  sealLabel?: string;
}

export function createBaimaEvent(): CampaignEventModalData {
  return {
    id: 'baima',
    title: '白马解围',
    subtitle: '建安五年 · 建功延津',
    speakerId: 'guojia',
    speakerName: '郭嘉',
    speakerTitle: '军师祭酒',
    sealLabel: '军急',
    body: '「颜良重兵围困白马！请明公声东击西，以轻骑直取中军；或暂避锋芒、收拢兵马固守官渡。」',
    choices: [
      {
        id: 'raid',
        label: '轻骑突袭',
        desc: '立即触发白马精锐骑兵突袭战，获胜可斩杀颜良。',
        tags: [
          { text: '-100 粮', tone: 'cost' },
          { text: '斩颜良', tone: 'gain' },
          { text: '敌军3回士气-15', tone: 'buff' },
        ],
      },
      {
        id: 'abandon',
        label: '弃白马守官渡',
        desc: '让出白马并将守军撤回官渡，永久加固前线防线。',
        tags: [
          { text: '+200 钱', tone: 'gain' },
          { text: '+150 粮', tone: 'gain' },
          { text: '官渡士气+10', tone: 'buff' },
        ],
      },
    ],
  };
}

export function createXuyouEvent(): CampaignEventModalData {
  return {
    id: 'xuyou',
    title: '许攸来投',
    subtitle: '天赐良机 · 破局关键',
    speakerId: 'xuyou',
    speakerName: '许攸',
    speakerTitle: '夜奔谋士',
    sealLabel: '秘策',
    body: '「袁公不听吾言！其全军粮草尽囤乌巢，仅两队步卒看守——今夜掀开迷雾，一举可破！」',
    choices: [
      {
        id: 'ack',
        label: '厚赏许攸，图谋乌巢',
        desc: '乌巢据点迷雾骤然掀开，显露其守军配置。',
        tags: [
          { text: '揭露乌巢', tone: 'gain' },
          { text: '守军虚弱', tone: 'buff' },
        ],
      },
    ],
  };
}

export function createWuchaoBurnedEvent(): CampaignEventModalData {
  return {
    id: 'wuchao',
    title: '火烧乌巢',
    subtitle: '奇袭得手 · 袁军震怖',
    speakerId: 'caocao',
    speakerName: '曹操',
    speakerTitle: '司空魏武',
    sealLabel: '大捷',
    body: '「冲天纸火吞没粮囤！袁本初粮道已断、全军哗然——传令各营，乘胜直取邺城！」',
    fireEffect: true,
    choices: [
      {
        id: 'ack',
        label: '乘胜追击，平定河北',
        desc: '袁军粮草产出归零，全军永久断粮并士气大崩。',
        tags: [
          { text: '敌军断粮', tone: 'danger' },
          { text: '敌士气上限-30', tone: 'buff' },
        ],
      },
    ],
  };
}

export function createChibiArrowsEvent(): CampaignEventModalData {
  return {
    id: 'chibi_arrows',
    title: '草船借箭',
    subtitle: '建安十三年 · 雾锁大江',
    speakerId: 'zhugeliang',
    speakerName: '诸葛亮',
    speakerTitle: '军师中郎将',
    sealLabel: '妙算',
    body: '「大江浓雾弥天，正宜泛舟诱敌借箭！若能趁势奇袭夏口，更可重创曹军水师。」',
    choices: [
      {
        id: 'raid',
        label: '雾夜借箭',
        desc: '触发夏口江雾奇袭战，获胜可斩蔡瑁并缴获军饷。',
        tags: [
          { text: '-80 粮', tone: 'cost' },
          { text: '斩蔡瑁', tone: 'gain' },
          { text: '+200 钱', tone: 'gain' },
        ],
      },
      {
        id: 'abandon',
        label: '收拢守赤壁',
        desc: '弃夏口退守赤壁，充实府库并加固南岸防线。',
        tags: [
          { text: '+200 钱', tone: 'gain' },
          { text: '+150 粮', tone: 'gain' },
          { text: '赤壁士气+10', tone: 'buff' },
        ],
      },
    ],
  };
}

export function createChibiWindEvent(): CampaignEventModalData {
  return {
    id: 'chibi_wind',
    title: '借东风',
    subtitle: '七星祭风 · 破敌良机',
    speakerId: 'zhugeliang',
    speakerName: '诸葛亮',
    speakerTitle: '军师中郎将',
    sealLabel: '天时',
    body: '「东南风骤起，江面雾散！探马回报曹军连环战船尽泊乌林，守备空虚，正是火攻良机。」',
    choices: [
      {
        id: 'ack',
        label: '东风大起，图谋乌林',
        desc: '乌林连环水寨迷雾掀开，显露其守军配置。',
        tags: [
          { text: '揭露乌林', tone: 'gain' },
          { text: '火攻时机', tone: 'buff' },
        ],
      },
    ],
  };
}

export function createChibiFireEvent(): CampaignEventModalData {
  return {
    id: 'chibi_fire',
    title: '火烧连营',
    subtitle: '东南风起 · 赤壁烈焰',
    speakerId: 'zhouyu',
    speakerName: '周瑜',
    speakerTitle: '大都督',
    sealLabel: '焚营',
    body: '「火船直插乌林连环寨，烈焰映红半壁长江！全军随我顺风追击，直取江陵！」',
    fireEffect: true,
    choices: [
      {
        id: 'ack',
        label: '乘胜追击，直取江陵',
        desc: '曹军粮草产出归零，全军永久断粮并士气大崩。',
        tags: [
          { text: '敌军断粮', tone: 'danger' },
          { text: '敌士气上限-30', tone: 'buff' },
        ],
      },
    ],
  };
}

export function createYilingCampEvent(): CampaignEventModalData {
  return {
    id: 'yiling_camp',
    title: '连营七百里',
    subtitle: '章武二年 · 挥师东进',
    speakerId: 'liubei',
    speakerName: '刘备',
    speakerTitle: '昭烈皇帝',
    sealLabel: '东征',
    body: '「关羽仇深，朕誓破东吴！三军是趁势突袭夷道锋锐，还是退敛猇亭稳扎稳打？」',
    choices: [
      {
        id: 'raid',
        label: '急袭夷道',
        desc: '立即发动夷道林间奇袭战，获胜可重创陆逊并缴获军饷。',
        tags: [
          { text: '-90 粮', tone: 'cost' },
          { text: '重创陆逊', tone: 'gain' },
          { text: '+200 钱', tone: 'gain' },
        ],
      },
      {
        id: 'abandon',
        label: '敛营固守',
        desc: '弃夷道退守猇亭，充实粮饷并加固前沿壁垒。',
        tags: [
          { text: '+200 钱', tone: 'gain' },
          { text: '+150 粮', tone: 'gain' },
          { text: '猇亭士气+10', tone: 'buff' },
        ],
      },
    ],
  };
}

export function createYilingHeatEvent(): CampaignEventModalData {
  return {
    id: 'yiling_heat',
    title: '盛夏移林',
    subtitle: '三伏酷暑 · 暗藏杀机',
    speakerId: 'luxun',
    speakerName: '陆逊',
    speakerTitle: '东吴大都督',
    sealLabel: '窥隙',
    body: '「蜀军久攻不下，已将连营移入密林避暑。北营粮囤守备空虚——密林迷雾尽揭！」',
    choices: [
      {
        id: 'ack',
        label: '速攻破局，抢占先机',
        desc: '猇亭北营迷雾掀开，显露其守军配置。',
        tags: [
          { text: '揭露北营', tone: 'gain' },
          { text: '奇袭机会', tone: 'buff' },
        ],
      },
    ],
  };
}

export function createYilingFireEvent(): CampaignEventModalData {
  return {
    id: 'yiling_fire',
    title: '火烧连营',
    subtitle: '林火冲天 · 断粮破敌',
    speakerId: 'liubei',
    speakerName: '刘备',
    speakerTitle: '昭烈皇帝',
    sealLabel: '焚营',
    body: '「反客为主，奇袭焚尽东吴猇亭北营！敌军粮道断绝、军心崩溃，乘势直取江陵！」',
    fireEffect: true,
    choices: [
      {
        id: 'ack',
        label: '乘胜追击，直取江陵',
        desc: '吴军粮草产出归零，全军永久断粮并士气大崩。',
        tags: [
          { text: '敌军断粮', tone: 'danger' },
          { text: '敌士气上限-30', tone: 'buff' },
        ],
      },
    ],
  };
}

export function createScenarioPrologue(
  scenarioId: 'guandu' | 'chibi' | 'yiling'
): CampaignEventModalData & { dioramaId: StoryDioramaId } {
  if (scenarioId === 'yiling') {
    return {
      id: 'yiling_camp',
      dioramaId: 'yiling_intro',
      title: '夷陵之战',
      subtitle: '章武二年 · 密林连营',
      speakerId: 'liubei',
      speakerName: '刘备',
      speakerTitle: '昭烈皇帝',
      sealLabel: '兴师',
      body: '「自白帝顺流而下，穿巫峡、入密林！以林掩箭，先夺夷陵，再焚北营直取江陵！」',
      choices: [
        {
          id: 'close',
          label: '鸣鼓出峡，进逼夷陵',
          desc: '合上史卷，返回夷陵密林大地图继续指挥。',
          tags: [
            { text: '目标：攻克江陵', tone: 'gain' },
            { text: '奇袭北营断粮', tone: 'buff' },
          ],
        },
      ],
    };
  }
  if (scenarioId === 'chibi') {
    return {
      id: 'chibi_wind',
      dioramaId: 'chibi_intro',
      title: '赤壁前哨',
      subtitle: '建安十三年 · 大江横波',
      speakerId: 'zhouyu',
      speakerName: '周瑜',
      speakerTitle: '大都督',
      sealLabel: '出师',
      body: '「曹操亲率大军南下，连营北岸。孙刘虽处劣势，然江雾、东风与连环水寨皆在我算中！」',
      choices: [
        {
          id: 'close',
          label: '升帆执鼓，布阵长江',
          desc: '合上史卷，返回赤壁前哨大地图继续指挥。',
          tags: [
            { text: '目标：攻克江陵', tone: 'gain' },
            { text: '奇袭乌林断粮', tone: 'buff' },
          ],
        },
      ],
    };
  }
  return {
    id: 'baima',
    dioramaId: 'guandu_intro',
    title: '官渡之战',
    subtitle: '建安五年 · 河北争锋',
    speakerId: 'caocao',
    speakerName: '曹操',
    speakerTitle: '司空魏武',
    sealLabel: '兴兵',
    body: '「袁绍拥兵十万，虎视许昌。我军以寡敌众，须守官渡、通粮道，伺机奇袭乌巢一举破敌！」',
    choices: [
      {
        id: 'close',
        label: '展开沙盘，运筹帷幄',
        desc: '合上史卷，返回官渡三线大地图继续指挥。',
        tags: [
          { text: '目标：攻克邺城', tone: 'gain' },
          { text: '火烧乌巢断粮', tone: 'buff' },
        ],
      },
    ],
  };
}

export function createScenarioEvent(id: CampaignEventId): CampaignEventModalData {
  switch (id) {
    case 'baima':
      return createBaimaEvent();
    case 'xuyou':
      return createXuyouEvent();
    case 'wuchao':
      return createWuchaoBurnedEvent();
    case 'chibi_arrows':
      return createChibiArrowsEvent();
    case 'chibi_wind':
      return createChibiWindEvent();
    case 'chibi_fire':
      return createChibiFireEvent();
    case 'yiling_camp':
      return createYilingCampEvent();
    case 'yiling_heat':
      return createYilingHeatEvent();
    case 'yiling_fire':
      return createYilingFireEvent();
  }
}
