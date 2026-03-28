const JAVA_CARDS = [
  {
    word: "class",
    phonetic: "class User { }",
    meaning: "定义对象模板的关键字",
    type: "面向对象",
    example: "使用 class 定义 Student 类后，才能基于它创建具体对象。",
    collocation: "class declaration",
    mnemonic: "class 就像蓝图，object 才是成品。"
  },
  {
    word: "object",
    phonetic: "User user = new User();",
    meaning: "根据类创建出的具体实例",
    type: "面向对象",
    example: "new User() 会在内存中创建一个真实可操作的对象。",
    collocation: "create an object",
    mnemonic: "类是模板，对象是按模板造出来的东西。"
  },
  {
    word: "constructor",
    phonetic: "public User(String name) { this.name = name; }",
    meaning: "创建对象时自动调用的初始化方法",
    type: "基础语法",
    example: "当执行 new User(\"Tom\") 时，会自动进入对应构造方法。",
    collocation: "default constructor",
    mnemonic: "构造方法专门负责对象出生时的初始化。"
  },
  {
    word: "this",
    phonetic: "this.name = name;",
    meaning: "表示当前对象本身",
    type: "基础语法",
    example: "当成员变量和参数同名时，可用 this 明确指向成员变量。",
    collocation: "this keyword",
    mnemonic: "this 就是“我自己这个对象”。"
  },
  {
    word: "static",
    phonetic: "static int count = 0;",
    meaning: "表示成员属于类而不属于单个对象",
    type: "类成员",
    example: "多个对象共享同一个 static 变量，而不是各自保存一份。",
    collocation: "static method",
    mnemonic: "static 像公告栏，所有对象都看同一块。"
  },
  {
    word: "final",
    phonetic: "final double PI = 3.14159;",
    meaning: "表示值不可改、方法不可重写或类不可继承",
    type: "修饰符",
    example: "final 变量一旦赋值，就不能再被重新赋值。",
    collocation: "final variable",
    mnemonic: "final 的核心意思就是“到此为止”。"
  },
  {
    word: "extends",
    phonetic: "class Dog extends Animal { }",
    meaning: "表示一个类继承另一个类",
    type: "继承",
    example: "Dog extends Animal 表示 Dog 自动拥有 Animal 的通用特征。",
    collocation: "class inheritance",
    mnemonic: "extends 可以理解成“扩展自”。"
  },
  {
    word: "implements",
    phonetic: "class Car implements Runnable { }",
    meaning: "表示类实现接口",
    type: "接口",
    example: "实现接口后，类必须补全接口中要求的方法。",
    collocation: "implement an interface",
    mnemonic: "implements 表示“按这份规范来做”。"
  },
  {
    word: "interface",
    phonetic: "interface Payable { void pay(); }",
    meaning: "定义行为规范的一种抽象结构",
    type: "接口",
    example: "多个类都能实现同一个接口，从而具备统一调用方式。",
    collocation: "functional interface",
    mnemonic: "接口像规则文档，只说要做什么，不说怎么做。"
  },
  {
    word: "abstract class",
    phonetic: "abstract class Animal { abstract void sound(); }",
    meaning: "不能直接实例化、用于被继承的抽象类",
    type: "抽象",
    example: "抽象类可包含普通方法，也可包含抽象方法。",
    collocation: "abstract method",
    mnemonic: "抽象类是半成品，等子类来补全。"
  },
  {
    word: "polymorphism",
    phonetic: "Animal a = new Dog();",
    meaning: "同一父类引用指向不同子类对象的特性",
    type: "面向对象",
    example: "父类变量可接收子类对象，运行时再决定调用哪个重写方法。",
    collocation: "runtime polymorphism",
    mnemonic: "同一个入口，不同对象表现不同。"
  },
  {
    word: "override",
    phonetic: "@Override public void run() { }",
    meaning: "子类重写父类已有方法",
    type: "继承",
    example: "重写后，子类可提供更符合自身需求的方法实现。",
    collocation: "method overriding",
    mnemonic: "父类有旧版本，子类给出新版本。"
  },
  {
    word: "overload",
    phonetic: "add(int a, int b) / add(double a, double b)",
    meaning: "同一个方法名对应多个参数列表",
    type: "方法",
    example: "重载发生在同一个类内，方法名相同但参数不同。",
    collocation: "method overloading",
    mnemonic: "同名不同参，是重载。"
  },
  {
    word: "try-catch",
    phonetic: "try { ... } catch (Exception e) { ... }",
    meaning: "用于捕获并处理运行时异常",
    type: "异常处理",
    example: "读取文件时可用 try-catch 防止程序因为异常直接中断。",
    collocation: "exception handling",
    mnemonic: "先尝试，出错再接住。"
  },
  {
    word: "throw",
    phonetic: "throw new IllegalArgumentException();",
    meaning: "主动抛出一个异常",
    type: "异常处理",
    example: "当参数非法时，可直接 throw 提示调用者处理错误。",
    collocation: "throw exception",
    mnemonic: "throw 就是把问题明确丢出去。"
  },
  {
    word: "List",
    phonetic: "List<String> names = new ArrayList<>();",
    meaning: "有序、可重复的集合接口",
    type: "集合框架",
    example: "当需要按顺序存储多个元素时，通常优先考虑 List。",
    collocation: "List collection",
    mnemonic: "List 像排队，顺序固定，元素可重复。"
  },
  {
    word: "Map",
    phonetic: "Map<String, Integer> scores = new HashMap<>();",
    meaning: "使用键值对存储数据的集合接口",
    type: "集合框架",
    example: "当需要通过 key 快速查 value 时，用 Map 很高效。",
    collocation: "key-value mapping",
    mnemonic: "Map 像字典，先找词条，再看解释。"
  },
  {
    word: "generic",
    phonetic: "List<String>",
    meaning: "在编译期约束集合或类中元素的数据类型",
    type: "泛型",
    example: "List<String> 能避免把整数误放进字符串列表。",
    collocation: "generic type",
    mnemonic: "泛型相当于先给容器贴上“只装这类东西”的标签。"
  },
  {
    word: "lambda",
    phonetic: "(x, y) -> x + y",
    meaning: "更简洁地表示函数式接口实现的语法",
    type: "函数式编程",
    example: "排序或遍历集合时，lambda 可以显著减少样板代码。",
    collocation: "lambda expression",
    mnemonic: "箭头左边是参数，右边是逻辑。"
  },
  {
    word: "Stream",
    phonetic: "list.stream().filter(x -> x > 0).toList()",
    meaning: "用于集合数据处理的链式操作工具",
    type: "函数式编程",
    example: "Stream 特别适合做过滤、映射、聚合等批量处理。",
    collocation: "stream pipeline",
    mnemonic: "把数据当成流水线，一步一步处理。"
  }
];

module.exports = {
  JAVA_CARDS
};
