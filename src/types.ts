export type Category = '肉系' | '魚系' | '野菜系' | 'その他';
export type CuisineType = 'すべて' | '和食' | '洋食' | '中華' | 'エスニック' | 'その他';
export type CookingMethod = 'すべて' | '炒め物' | '煮物' | '焼き物' | '揚げ物' | '蒸し物' | '和え物' | '汁物' | '麺類' | 'ご飯もの' | 'サラダ' | '電子レンジ' | 'その他';
export type RecipeMode = '簡単' | 'こだわり';

export interface Ingredient {
  id: string;
  name: string;
  category: Category;
  isPopular?: boolean;
  isSeasonal?: boolean;
}

export interface Seasoning {
  id: string;
  name: string;
}

export interface Recipe {
  title: string;
  description: string;
  ingredients: string[];
  steps: string[];
  saltReductionTips: string[];
  estimatedCostPerServing: number;
  cuisineType: string;
  imageUrl?: string;
  searchKeywords: string[];
}
