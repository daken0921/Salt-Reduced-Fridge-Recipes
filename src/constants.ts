import { Ingredient, Category, CuisineType, CookingMethod } from './types';

export const CATEGORIES: Category[] = ['肉系', '魚系', '野菜系', 'その他'];
export const CUISINE_TYPES: CuisineType[] = ['和食', '洋食', '中華', 'エスニック', 'その他'];
export const COOKING_METHODS: CookingMethod[] = ['炒め物', '煮物', '焼き物', '揚げ物', '蒸し物', '和え物', '汁物', '麺類', 'ご飯もの', 'サラダ', '電子レンジ', 'その他'];

export const INGREDIENTS: Ingredient[] = [
  // 肉系
  { id: '1', name: '鶏もも肉', category: '肉系', isPopular: true },
  { id: '2', name: '豚バラ肉', category: '肉系', isPopular: true },
  { id: '3', name: '牛こま切れ肉', category: '肉系' },
  { id: '4', name: 'ひき肉', category: '肉系', isPopular: true },
  { id: '5', name: '鶏むね肉', category: '肉系' },
  { id: '23', name: '豚こま肉', category: '肉系', isPopular: true },
  // 魚系
  { id: '6', name: '鮭', category: '魚系', isPopular: true },
  { id: '7', name: '鯖', category: '魚系', isPopular: true },
  { id: '8', name: '鱈', category: '魚系', isSeasonal: true },
  { id: '9', name: 'ぶり', category: '魚系', isSeasonal: true },
  { id: '10', name: 'あじ', category: '魚系' },
  // 野菜系
  { id: '11', name: 'キャベツ', category: '野菜系', isPopular: true },
  { id: '12', name: '玉ねぎ', category: '野菜系', isPopular: true },
  { id: '13', name: '人参', category: '野菜系', isPopular: true },
  { id: '14', name: '白菜', category: '野菜系', isSeasonal: true },
  { id: '15', name: '大根', category: '野菜系', isSeasonal: true },
  { id: '16', name: 'ほうれん草', category: '野菜系', isSeasonal: true },
  { id: '17', name: 'ブロッコリー', category: '野菜系' },
  { id: '24', name: 'ねぎ', category: '野菜系', isPopular: true },
  { id: '25', name: 'レタス', category: '野菜系' },
  { id: '26', name: 'じゃがいも', category: '野菜系', isPopular: true },
  // その他
  { id: '18', name: '豆腐', category: 'その他', isPopular: true },
  { id: '19', name: '卵', category: 'その他', isPopular: true },
  { id: '20', name: 'きのこ類', category: 'その他', isPopular: true },
  { id: '21', name: '納豆', category: 'その他' },
  { id: '22', name: 'こんにゃく', category: 'その他' },
  { id: '27', name: 'あぶらあげ', category: 'その他' },
];

export const COMMON_SEASONINGS = [
  '醤油', '味噌', '塩', '砂糖', '酢', 'みりん', '酒', 'マヨネーズ', 'ケチャップ', 'オイスターソース', '鶏ガラスープの素', 'コンソメ', 'だし汁', 'ごま油', 'オリーブオイル', 'にんにく', 'しょうが', 'わさび', 'からし', 'カレー粉', 'ブラックペッパー', '片栗粉', '味の素', 'ナンプラー'
];
