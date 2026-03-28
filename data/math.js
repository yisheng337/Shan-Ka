const MATH_CARDS = [
  {
    word: "二次方程求根公式",
    phonetic: "x = (-b +/- sqrt(b^2 - 4ac)) / 2a",
    meaning: "用于求解 ax^2 + bx + c = 0 的两个根",
    type: "代数",
    example: "已知 2x^2 + 3x - 2 = 0，可代入公式求得 x = 1/2 或 x = -2。",
    collocation: "配合判别式 b^2 - 4ac 使用",
    mnemonic: "先看负 b，再看根号，再整体除以 2a。"
  },
  {
    word: "勾股定理",
    phonetic: "a^2 + b^2 = c^2",
    meaning: "直角三角形两条直角边平方和等于斜边平方",
    type: "几何",
    example: "若直角三角形两边为 3 和 4，则斜边为 5。",
    collocation: "直角三角形边长计算",
    mnemonic: "直角出现时，优先想到平方和。"
  },
  {
    word: "一次函数斜截式",
    phonetic: "y = kx + b",
    meaning: "表示直线斜率和纵轴截距的标准形式",
    type: "代数",
    example: "若直线斜率为 2，截距为 3，则函数写作 y = 2x + 3。",
    collocation: "斜率 k，截距 b",
    mnemonic: "k 管倾斜，b 管起点。"
  },
  {
    word: "等差数列通项公式",
    phonetic: "an = a1 + (n - 1)d",
    meaning: "求等差数列第 n 项的公式",
    type: "数列",
    example: "首项为 5、公差为 3 的等差数列，第 4 项为 14。",
    collocation: "首项 a1，公差 d",
    mnemonic: "首项不动，后面补上 n-1 个公差。"
  },
  {
    word: "等比数列通项公式",
    phonetic: "an = a1 * q^(n - 1)",
    meaning: "求等比数列第 n 项的公式",
    type: "数列",
    example: "首项为 2、公比为 3 的等比数列，第 4 项为 54。",
    collocation: "首项 a1，公比 q",
    mnemonic: "每往后一项，就多乘一次公比。"
  },
  {
    word: "导数定义",
    phonetic: "f'(x) = lim(h->0) [f(x+h)-f(x)] / h",
    meaning: "表示函数在某一点的瞬时变化率",
    type: "微积分",
    example: "函数 y = x^2 的导数为 2x，在 x = 3 时变化率为 6。",
    collocation: "变化率，切线斜率",
    mnemonic: "导数就是函数变化有多快。"
  },
  {
    word: "不定积分基本形式",
    phonetic: "∫x^n dx = x^(n+1)/(n+1) + C",
    meaning: "n 不等于 -1 时的幂函数积分公式",
    type: "微积分",
    example: "∫x^2 dx = x^3 / 3 + C。",
    collocation: "积分常数 C",
    mnemonic: "指数加一，再除以新的指数。"
  },
  {
    word: "对数换底公式",
    phonetic: "log_a b = log_c b / log_c a",
    meaning: "将对数底数转化为更方便计算的形式",
    type: "对数",
    example: "计算 log_2 8 时，可转成常用对数再相除。",
    collocation: "常用对数，底数转换",
    mnemonic: "真数在上，底数在下。"
  },
  {
    word: "正弦定理",
    phonetic: "a / sinA = b / sinB = c / sinC",
    meaning: "任意三角形中边与其对角正弦成比例",
    type: "三角",
    example: "已知两角一边时，可用正弦定理求未知边。",
    collocation: "边角对应关系",
    mnemonic: "边找对角，除以正弦。"
  },
  {
    word: "余弦定理",
    phonetic: "c^2 = a^2 + b^2 - 2ab cosC",
    meaning: "已知两边及夹角时求第三边",
    type: "三角",
    example: "已知两边长度和夹角，可直接代入余弦定理计算第三边。",
    collocation: "两边夹角，第三边",
    mnemonic: "像勾股，但要减去 2ab cosC。"
  },
  {
    word: "圆面积公式",
    phonetic: "S = πr^2",
    meaning: "求圆形区域面积的公式",
    type: "几何",
    example: "半径为 3 的圆，面积为 9π。",
    collocation: "半径 r，面积 S",
    mnemonic: "面积就记住 pi 乘半径平方。"
  },
  {
    word: "圆周长公式",
    phonetic: "C = 2πr",
    meaning: "求圆一周长度的公式",
    type: "几何",
    example: "半径为 5 的圆，周长为 10π。",
    collocation: "半径 r，周长 C",
    mnemonic: "圆走一圈，就是两个半径乘 pi。"
  },
  {
    word: "排列公式",
    phonetic: "A(n,m) = n! / (n-m)!",
    meaning: "从 n 个元素中取 m 个并考虑顺序的计数公式",
    type: "概率统计",
    example: "从 5 个人中选 3 人排成一列，共有 60 种排法。",
    collocation: "考虑顺序，排列问题",
    mnemonic: "排列看位置，顺序不能乱。"
  },
  {
    word: "组合公式",
    phonetic: "C(n,m) = n! / [m!(n-m)!]",
    meaning: "从 n 个元素中取 m 个但不考虑顺序的计数公式",
    type: "概率统计",
    example: "从 5 个人中选 3 人开会，共有 10 种选法。",
    collocation: "不考虑顺序，组合问题",
    mnemonic: "组合不看位置，只看选了谁。"
  },
  {
    word: "概率基本公式",
    phonetic: "P(A) = favorable outcomes / total outcomes",
    meaning: "事件概率等于有利结果数除以总结果数",
    type: "概率统计",
    example: "掷一枚骰子出现偶数的概率是 3/6，也就是 1/2。",
    collocation: "古典概率，等可能事件",
    mnemonic: "概率本质就是有利比总数。"
  },
  {
    word: "标准差",
    phonetic: "σ = sqrt(Σ(x - μ)^2 / N)",
    meaning: "衡量数据离散程度的指标",
    type: "统计",
    example: "标准差越大，说明数据分布越分散。",
    collocation: "均值 μ，离散程度",
    mnemonic: "先求离均差平方，再平均，最后开根。"
  }
];

module.exports = {
  MATH_CARDS
};
