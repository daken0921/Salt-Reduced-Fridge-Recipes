/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  ChefHat, 
  Heart, 
  Plus, 
  X, 
  Leaf, 
  Flame, 
  Fish, 
  Utensils,
  Star,
  Check,
  Loader2,
  ArrowRight,
  Share2,
  Microwave
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { INGREDIENTS, CATEGORIES, COMMON_SEASONINGS, CUISINE_TYPES, COOKING_METHODS } from './constants';
import { Ingredient, Category, Recipe, CuisineType, RecipeMode, CookingMethod } from './types';
import { generateLowSaltRecipes, generateRecipeImage } from './services/geminiService';
import Markdown from 'react-markdown';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [selectedIngredients, setSelectedIngredients] = useState<string[]>([]);
  const [favoriteIngredients, setFavoriteIngredients] = useState<string[]>(() => {
    const saved = localStorage.getItem('fav_ingredients');
    return saved ? JSON.parse(saved) : [];
  });
  const [favoriteSeasonings, setFavoriteSeasonings] = useState<string[]>(() => {
    const saved = localStorage.getItem('fav_seasonings');
    return saved ? JSON.parse(saved) : COMMON_SEASONINGS; // Default to all common seasonings
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<Category | 'すべて' | '人気' | '旬' | 'お気に入り'>('すべて');
  const [cuisineType, setCuisineType] = useState<CuisineType>('すべて');
  const [cookingMethod, setCookingMethod] = useState<CookingMethod>('すべて');
  const [recipeMode, setRecipeMode] = useState<RecipeMode>('簡単');
  const [isBento, setIsBento] = useState(false);
  const [servings, setServings] = useState(2);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customIngredients, setCustomIngredients] = useState<Ingredient[]>(() => {
    const saved = localStorage.getItem('custom_ingredients');
    return saved ? JSON.parse(saved) : [];
  });
  const [newIngredientName, setNewIngredientName] = useState('');
  const [newIngredientCategory, setNewIngredientCategory] = useState<Category>('その他');
  const [customSeasonings, setCustomSeasonings] = useState<string[]>(() => {
    const saved = localStorage.getItem('custom_seasonings');
    return saved ? JSON.parse(saved) : [];
  });
  const [newSeasoningName, setNewSeasoningName] = useState('');

  useEffect(() => {
    localStorage.setItem('custom_ingredients', JSON.stringify(customIngredients));
  }, [customIngredients]);

  useEffect(() => {
    localStorage.setItem('custom_seasonings', JSON.stringify(customSeasonings));
  }, [customSeasonings]);

  useEffect(() => {
    localStorage.setItem('fav_ingredients', JSON.stringify(favoriteIngredients));
  }, [favoriteIngredients]);

  useEffect(() => {
    localStorage.setItem('fav_seasonings', JSON.stringify(favoriteSeasonings));
  }, [favoriteSeasonings]);

  const filteredIngredients = useMemo(() => {
    let list = [...INGREDIENTS, ...customIngredients];
    
    if (activeCategory === '人気') {
      list = list.filter(i => i.isPopular);
    } else if (activeCategory === '旬') {
      list = list.filter(i => i.isSeasonal);
    } else if (activeCategory === 'お気に入り') {
      list = list.filter(i => favoriteIngredients.includes(i.name));
    } else if (activeCategory !== 'すべて') {
      list = list.filter(i => i.category === activeCategory);
    }

    if (searchQuery) {
      list = list.filter(i => i.name.includes(searchQuery));
    }

    return list;
  }, [activeCategory, searchQuery, favoriteIngredients, customIngredients]);

  const toggleIngredient = (name: string) => {
    setSelectedIngredients(prev => 
      prev.includes(name) ? prev.filter(i => i !== name) : [...prev, name]
    );
  };

  const toggleFavoriteIngredient = (name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavoriteIngredients(prev => 
      prev.includes(name) ? prev.filter(i => i !== name) : [...prev, name]
    );
  };

  const toggleFavoriteSeasoning = (name: string) => {
    setFavoriteSeasonings(prev => 
      prev.includes(name) ? prev.filter(i => i !== name) : [...prev, name]
    );
  };

  const addCustomSeasoning = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSeasoningName.trim()) return;
    
    const name = newSeasoningName.trim();
    if (!COMMON_SEASONINGS.includes(name) && !customSeasonings.includes(name)) {
      setCustomSeasonings(prev => [...prev, name]);
      setFavoriteSeasonings(prev => [...prev, name]);
    }
    setNewSeasoningName('');
  };

  const removeCustomSeasoning = (name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCustomSeasonings(prev => prev.filter(s => s !== name));
    setFavoriteSeasonings(prev => prev.filter(s => s !== name));
  };

  const addCustomIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIngredientName.trim()) return;
    
    const newIng: Ingredient = {
      id: `custom-${Date.now()}`,
      name: newIngredientName.trim(),
      category: newIngredientCategory
    };
    
    setCustomIngredients(prev => [...prev, newIng]);
    setSelectedIngredients(prev => [...prev, newIng.name]);
    setActiveCategory('すべて');
    setNewIngredientName('');
  };

  const removeCustomIngredient = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCustomIngredients(prev => prev.filter(i => i.id !== id));
    // Also remove from selected if it was selected
    const ing = customIngredients.find(i => i.id === id);
    if (ing) {
      setSelectedIngredients(prev => prev.filter(name => name !== ing.name));
    }
  };

  const handleGenerate = async (options?: { skipImages?: boolean }) => {
    if (selectedIngredients.length === 0) {
      setError('食材を1つ以上選択してください。');
      return;
    }
    setLoading(true);
    setError(null);
    setRecipes([]);

    // Timeout helper
    const timeout = (ms: number) => new Promise((_, reject) => 
      setTimeout(() => reject(new Error('TIMEOUT')), ms)
    );

    try {
      // 60 seconds timeout for 3 recipes generation (increased from 45s)
      const results = await Promise.race([
        generateLowSaltRecipes(
          selectedIngredients, 
          favoriteSeasonings,
          cuisineType,
          cookingMethod,
          isBento,
          servings,
          recipeMode,
          options?.skipImages // Pass skipImages as isQuick
        ),
        timeout(60000)
      ]) as Recipe[];

      setRecipes(results);
      setLoading(false);

      // Scroll to recipe
      setTimeout(() => {
        document.getElementById('recipe-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);

      // Generate images asynchronously for all recipes if not skipped
      if (!options?.skipImages) {
        setImageLoading(true);
        
        const imagePromises = results.map(async (res, index) => {
          try {
            const imageUrl = await Promise.race([
              generateRecipeImage(res.title, res.description, selectedIngredients),
              timeout(30000) // Increased from 20s
            ]) as string | null;

            if (imageUrl) {
              setRecipes(prev => {
                const newRecipes = [...prev];
                if (newRecipes[index]) {
                  newRecipes[index] = { ...newRecipes[index], imageUrl };
                }
                return newRecipes;
              });
            }
          } catch (imgErr) {
            console.warn(`Image generation for recipe ${index} failed:`, imgErr);
          }
        });

        await Promise.all(imagePromises);
        setImageLoading(false);
      }

    } catch (err: any) {
      if (err.message === 'TIMEOUT') {
        setError('生成に時間がかかりすぎています。通信環境が不安定な可能性があるため、少し時間を置いてから再度お試しください。');
      } else if (err.message?.includes('quota') || err.message?.includes('429')) {
        setError('リクエストが多すぎます。少し待ってから再度お試しください。');
      } else {
        setError('レシピの生成中にエラーが発生しました。通信環境を確認して、もう一度お試しください。');
      }
      console.error(err);
      setLoading(false);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      alert('URLをクリップボードにコピーしました！友達に送って共有してください。');
    } catch (err) {
      console.error('Failed to copy: ', err);
    }
  };

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-30 px-4 py-4 shadow-sm">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-emerald-200">
              <ChefHat size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-stone-800">減塩冷蔵庫レシピ</h1>
              <p className="text-[10px] uppercase tracking-widest text-stone-400 font-semibold">AI Powered Salt Reduction</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={handleShare}
              className="text-stone-500 hover:text-stone-800 transition-colors p-2 hover:bg-stone-50 rounded-full"
              title="Share"
            >
              <Share2 size={20} />
            </button>
            <button 
              onClick={() => {
                setRecipes([]);
                setSelectedIngredients([]);
              }}
              className="text-stone-500 hover:text-stone-800 transition-colors p-2 hover:bg-stone-50 rounded-full"
              title="Reset"
            >
              <Utensils size={20} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-8 space-y-12">
        {/* Ingredient Selection Section */}
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-3xl serif italic font-medium">Fridge</h2>
              <p className="text-stone-500 text-sm">冷蔵庫にある食材を選んでください</p>
            </div>
            
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <form onSubmit={addCustomIngredient} className="flex items-center gap-2 bg-white border border-stone-200 rounded-full pl-4 pr-1 py-1 w-full md:w-auto">
                <input 
                  type="text" 
                  placeholder="食材を追加..." 
                  value={newIngredientName}
                  onChange={(e) => setNewIngredientName(e.target.value)}
                  className="bg-transparent text-sm focus:outline-none w-24 sm:w-32"
                />
                <select 
                  value={newIngredientCategory}
                  onChange={(e) => setNewIngredientCategory(e.target.value as Category)}
                  className="text-[10px] font-bold uppercase tracking-widest text-stone-400 bg-stone-50 px-2 py-1 rounded-full border-none focus:ring-0 cursor-pointer"
                >
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <button 
                  type="submit"
                  className="w-8 h-8 bg-stone-800 text-white rounded-full flex items-center justify-center hover:bg-stone-700 transition-colors"
                >
                  <Plus size={16} />
                </button>
              </form>

              <div className="relative group w-full md:w-auto">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 group-focus-within:text-emerald-600 transition-colors" size={18} />
                <input 
                  type="text" 
                  placeholder="食材を検索..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-2 bg-white border border-stone-200 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all w-full md:w-48"
                />
              </div>
            </div>
          </div>

          {/* Categories */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2 overflow-x-auto pb-2 scrollbar-hide flex-1">
              {['すべて', '人気', '旬', 'お気に入り', ...CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat as any)}
                  className={cn(
                    "px-4 py-1.5 rounded-full text-sm font-medium transition-all whitespace-nowrap border",
                    activeCategory === cat 
                      ? "bg-stone-800 text-white border-stone-800 shadow-md" 
                      : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
                  )}
                >
                  {cat === '人気' && <Flame size={14} className="inline mr-1" />}
                  {cat === '旬' && <Leaf size={14} className="inline mr-1" />}
                  {cat === 'お気に入り' && <Star size={14} className="inline mr-1" />}
                  {cat}
                </button>
              ))}
            </div>
            
            <AnimatePresence>
              {activeCategory === 'お気に入り' && favoriteIngredients.length > 0 && (
                <motion.button
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  onClick={() => {
                    setSelectedIngredients(prev => {
                      const combined = [...new Set([...prev, ...favoriteIngredients])];
                      return combined;
                    });
                  }}
                  className="px-4 py-1.5 rounded-full text-xs font-bold bg-amber-500 text-white shadow-lg shadow-amber-200 hover:bg-amber-600 transition-all whitespace-nowrap flex items-center gap-1.5"
                >
                  <Check size={14} />
                  すべて選択
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          {/* Ingredient Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            <AnimatePresence mode="popLayout">
              {filteredIngredients.map((ingredient) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  key={ingredient.id}
                  onClick={() => toggleIngredient(ingredient.name)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleIngredient(ingredient.name);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  className={cn(
                    "relative p-4 rounded-2xl border text-left transition-all group cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
                    selectedIngredients.includes(ingredient.name)
                      ? "bg-emerald-50 border-emerald-200 ring-1 ring-emerald-200"
                      : "bg-white border-stone-100 hover:border-stone-300 shadow-sm"
                  )}
                >
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-1.5">
                        <span className={cn(
                          "text-[10px] font-bold uppercase tracking-tighter px-1.5 py-0.5 rounded",
                          ingredient.category === '肉系' ? "bg-red-50 text-red-600" :
                          ingredient.category === '魚系' ? "bg-blue-50 text-blue-600" :
                          ingredient.category === '野菜系' ? "bg-green-50 text-green-600" :
                          "bg-stone-100 text-stone-600"
                        )}>
                          {ingredient.category}
                        </span>
                        {ingredient.id.startsWith('custom-') && (
                          <button 
                            onClick={(e) => removeCustomIngredient(ingredient.id, e)}
                            className="text-stone-300 hover:text-red-400 transition-colors"
                            title="削除"
                          >
                            <X size={12} />
                          </button>
                        )}
                      </div>
                      <button 
                        onClick={(e) => toggleFavoriteIngredient(ingredient.name, e)}
                        onKeyDown={(e) => e.stopPropagation()}
                        className={cn(
                          "transition-colors p-1 -m-1 rounded-full hover:bg-stone-50",
                          favoriteIngredients.includes(ingredient.name) ? "text-amber-400" : "text-stone-200 group-hover:text-stone-300"
                        )}
                      >
                        <Star size={16} fill={favoriteIngredients.includes(ingredient.name) ? "currentColor" : "none"} />
                      </button>
                    </div>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-stone-800">{ingredient.name}</span>
                    {selectedIngredients.includes(ingredient.name) && (
                      <div className="bg-emerald-500 text-white rounded-full p-0.5">
                        <Check size={12} />
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </section>

        {/* Selected Ingredients Bar */}
        {selectedIngredients.length > 0 && (
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="bg-stone-800 text-white p-4 rounded-3xl flex flex-wrap items-center gap-2 shadow-xl"
          >
            <span className="text-xs font-bold uppercase tracking-widest opacity-50 ml-2 mr-2">Selected:</span>
            {selectedIngredients.map(name => (
              <span key={name} className="bg-stone-700 px-3 py-1 rounded-full text-sm flex items-center gap-1">
                {name}
                <button onClick={() => toggleIngredient(name)}><X size={14} /></button>
              </span>
            ))}
            <button 
              onClick={() => setSelectedIngredients([])}
              className="text-xs underline opacity-50 hover:opacity-100 ml-auto mr-2"
            >
              Clear All
            </button>
          </motion.div>
        )}

        {/* Cuisine & Mode Selection */}
        <section className="grid md:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-xl serif italic font-medium">Cuisine Type</h3>
                <p className="text-stone-500 text-xs">料理のジャンルを選択</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {['すべて', ...CUISINE_TYPES].map((type) => (
                  <button
                    key={type}
                    onClick={() => setCuisineType(type as any)}
                    className={cn(
                      "px-4 py-2 rounded-xl text-sm font-medium border transition-all",
                      cuisineType === type 
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-md" 
                        : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
                    )}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-xl serif italic font-medium">Cooking Method</h3>
                <p className="text-stone-500 text-xs">調理方法を選択</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {['すべて', ...COOKING_METHODS].map((method) => (
                  <button
                    key={method}
                    onClick={() => setCookingMethod(method as any)}
                    className={cn(
                      "px-4 py-2 rounded-xl text-sm font-medium border transition-all flex items-center gap-2",
                      cookingMethod === method 
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-md" 
                        : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
                    )}
                  >
                    {method === '電子レンジ' && <Microwave size={16} />}
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-xl serif italic font-medium">Recipe Mode</h3>
                <p className="text-stone-500 text-xs">調理のスタイルを選択</p>
              </div>
              <div className="flex gap-2">
                {(['簡単', 'こだわり'] as RecipeMode[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setRecipeMode(mode)}
                    className={cn(
                      "flex-1 px-4 py-3 rounded-2xl text-sm font-bold border transition-all flex items-center justify-center gap-2",
                      recipeMode === mode 
                        ? "bg-stone-800 text-white border-stone-800 shadow-lg" 
                        : "bg-white text-stone-400 border-stone-200 hover:border-stone-400"
                    )}
                  >
                    {mode === '簡単' ? <Flame size={16} /> : <Star size={16} />}
                    {mode === '簡単' ? '簡単レシピ' : 'こだわり'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-1">
              <h3 className="text-xl serif italic font-medium">Options</h3>
              <p className="text-stone-500 text-xs">人数とお弁当の設定</p>
            </div>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2 bg-white border border-stone-200 rounded-2xl p-1">
                {[1, 2, 3, 4].map(n => (
                  <button
                    key={n}
                    onClick={() => setServings(n)}
                    className={cn(
                      "w-10 h-10 rounded-xl text-sm font-bold transition-all",
                      servings === n ? "bg-stone-800 text-white" : "text-stone-400 hover:text-stone-600"
                    )}
                  >
                    {n}
                  </button>
                ))}
                <span className="text-xs font-bold text-stone-400 px-2">人前</span>
              </div>

              <button
                onClick={() => setIsBento(!isBento)}
                className={cn(
                  "flex items-center gap-2 px-6 py-3 rounded-2xl font-bold text-sm border transition-all",
                  isBento 
                    ? "bg-amber-500 text-white border-amber-500 shadow-lg shadow-amber-200" 
                    : "bg-white text-stone-400 border-stone-200 hover:border-stone-300"
                )}
              >
                <div className={cn(
                  "w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all",
                  isBento ? "border-white bg-white" : "border-stone-200"
                )}>
                  {isBento && <Check size={10} className="text-amber-500" />}
                </div>
                お弁当用
              </button>
            </div>
          </div>
        </section>

        {/* Seasonings Section */}
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-3xl serif italic font-medium">Seasonings</h2>
              <p className="text-stone-500 text-sm">お気に入りの調味料を教えてください（減塩の工夫に活用します）</p>
            </div>

            <form onSubmit={addCustomSeasoning} className="flex items-center gap-2 bg-white border border-stone-200 rounded-full pl-4 pr-1 py-1 w-full md:w-auto">
              <input 
                type="text" 
                placeholder="調味料を追加..." 
                value={newSeasoningName}
                onChange={(e) => setNewSeasoningName(e.target.value)}
                className="bg-transparent text-sm focus:outline-none w-full md:w-32"
              />
              <button 
                type="submit"
                className="w-8 h-8 bg-stone-800 text-white rounded-full flex items-center justify-center hover:bg-stone-700 transition-colors"
              >
                <Plus size={16} />
              </button>
            </form>
          </div>
          
          <div className="flex flex-wrap gap-2">
            {[...COMMON_SEASONINGS, ...customSeasonings].map(s => (
              <button
                key={s}
                onClick={() => toggleFavoriteSeasoning(s)}
                className={cn(
                  "px-4 py-2 rounded-xl text-sm font-medium border transition-all flex items-center gap-2 group",
                  favoriteSeasonings.includes(s)
                    ? "bg-amber-50 border-amber-200 text-amber-900 shadow-sm"
                    : "bg-white border-stone-100 text-stone-600 hover:border-stone-300"
                )}
              >
                {s}
                <div className="flex items-center gap-1">
                  {favoriteSeasonings.includes(s) ? <Heart size={14} fill="currentColor" className="text-amber-500" /> : <Plus size={14} className="text-stone-300" />}
                  {customSeasonings.includes(s) && (
                    <X 
                      size={14} 
                      className="text-stone-300 hover:text-red-500 transition-colors" 
                      onClick={(e) => removeCustomSeasoning(s, e)}
                    />
                  )}
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Generate Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-8">
          <button
            onClick={() => handleGenerate()}
            disabled={loading || selectedIngredients.length === 0}
            className={cn(
              "group relative px-10 py-5 rounded-full font-bold text-lg transition-all flex items-center gap-3 overflow-hidden shadow-2xl w-full sm:w-auto",
              loading || selectedIngredients.length === 0
                ? "bg-stone-200 text-stone-400 cursor-not-allowed"
                : "bg-emerald-600 text-white hover:bg-emerald-700 hover:scale-105 active:scale-95"
            )}
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={24} />
                <span>レシピを考えています...</span>
              </>
            ) : (
              <>
                <ChefHat size={24} />
                <span>減塩レシピを作る</span>
                <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
              </>
            )}
          </button>

          <button
            onClick={() => handleGenerate({ skipImages: true })}
            disabled={loading || selectedIngredients.length === 0}
            className={cn(
              "group relative px-10 py-5 rounded-full font-bold text-lg transition-all flex items-center gap-3 overflow-hidden border-2 w-full sm:w-auto",
              loading || selectedIngredients.length === 0
                ? "border-stone-200 text-stone-300 cursor-not-allowed"
                : "border-stone-800 text-stone-800 hover:bg-stone-800 hover:text-white hover:scale-105 active:scale-95"
            )}
          >
            {loading ? (
              <Loader2 className="animate-spin" size={24} />
            ) : (
              <>
                <Flame size={24} />
                <span>画像なしでサクッと作る</span>
              </>
            )}
          </button>

          <button
            onClick={() => {
              setCookingMethod('電子レンジ');
              handleGenerate();
            }}
            disabled={loading || selectedIngredients.length === 0}
            className={cn(
              "group relative px-10 py-5 rounded-full font-bold text-lg transition-all flex items-center gap-3 overflow-hidden border-2 w-full sm:w-auto",
              loading || selectedIngredients.length === 0
                ? "border-stone-200 text-stone-300 cursor-not-allowed"
                : "border-amber-500 text-amber-600 hover:bg-amber-500 hover:text-white hover:scale-105 active:scale-95"
            )}
          >
            {loading ? (
              <Loader2 className="animate-spin" size={24} />
            ) : (
              <>
                <Microwave size={24} />
                <span>レンジで完結レシピ</span>
              </>
            )}
          </button>
        </div>

        {error && (
          <p className="text-center text-red-500 text-sm font-medium">{error}</p>
        )}

        {/* Recipe Display Section */}
        <AnimatePresence>
          {recipes.length > 0 && (
            <motion.section 
              id="recipe-section"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              className="pt-12 space-y-12"
            >
              <div className="text-center space-y-2">
                <h2 className="text-3xl serif italic font-medium">Suggested Recipes</h2>
                <p className="text-stone-500">あなたにぴったりの減塩レシピを3つ提案します</p>
              </div>

              <div className="space-y-16">
                {recipes.map((recipe, index) => (
                  <div key={index} className="bg-white rounded-[40px] border border-stone-200 shadow-2xl overflow-hidden">
                    <div className="aspect-video bg-stone-100 relative overflow-hidden flex items-center justify-center">
                      {recipe.imageUrl ? (
                        <img 
                          src={recipe.imageUrl} 
                          alt={recipe.title} 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : imageLoading ? (
                        <div className="flex flex-col items-center gap-4">
                          <Loader2 className="animate-spin text-emerald-600" size={40} />
                          <p className="text-stone-400 text-sm font-medium animate-pulse">AIが料理のイメージを生成中...</p>
                        </div>
                      ) : (
                        <div className="absolute inset-0 opacity-10">
                          <div className="grid grid-cols-10 gap-4 p-4">
                            {Array.from({ length: 50 }).map((_, i) => (
                              <Utensils key={i} size={24} />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="p-8 md:p-12 space-y-12">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <span className="bg-emerald-100 text-emerald-700 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded">
                              {recipe.cuisineType}
                            </span>
                            {isBento && (
                              <span className="bg-amber-100 text-amber-700 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded">
                                Bento Mode
                              </span>
                            )}
                            <span className="bg-stone-100 text-stone-600 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded">
                              Option {index + 1}
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <a 
                              href={`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(`【減塩冷蔵庫レシピ】\n${recipe.title}\n${recipe.description}`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-8 h-8 bg-[#06C755] text-white rounded-full flex items-center justify-center hover:scale-110 transition-transform shadow-sm"
                              title="LINEで共有"
                            >
                              <span className="font-bold text-[10px]">LINE</span>
                            </a>
                            <a 
                              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(`【減塩冷蔵庫レシピ】\n${recipe.title}\n${recipe.description}\n${window.location.href}`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-8 h-8 bg-black text-white rounded-full flex items-center justify-center hover:scale-110 transition-transform shadow-sm"
                              title="Xで共有"
                            >
                              <X size={14} />
                            </a>
                            <button 
                              onClick={() => {
                                const text = `【減塩冷蔵庫レシピ】\n${recipe.title}\n\n${recipe.description}\n\n作り方はこちら:\n${window.location.href}`;
                                navigator.clipboard.writeText(text);
                                alert('レシピをコピーしました！');
                              }}
                              className="w-8 h-8 bg-stone-100 text-stone-600 rounded-full flex items-center justify-center hover:bg-stone-200 transition-colors shadow-sm"
                              title="コピー"
                            >
                              <Share2 size={14} />
                            </button>
                          </div>
                        </div>
                        <h3 className="text-4xl serif italic font-bold text-stone-900">{recipe.title}</h3>
                        <p className="text-stone-600 leading-relaxed max-w-3xl">{recipe.description}</p>
                      </div>

                      <div className="grid md:grid-cols-3 gap-12">
                        <div className="space-y-8">
                          {recipe.estimatedCostPerServing !== undefined && (
                            <div className="bg-stone-50 p-6 rounded-3xl border border-stone-100">
                              <div className="flex justify-between items-end mb-4">
                                <div>
                                  <h4 className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-1">Estimated Cost</h4>
                                  <div className="text-3xl font-bold text-stone-800">
                                    ¥{recipe.estimatedCostPerServing}
                                    <span className="text-sm font-normal text-stone-400 ml-1">/ serving</span>
                                  </div>
                                </div>
                              </div>
                              <p className="text-[10px] text-stone-400 leading-tight">
                                ※価格は一般的な小売価格に基づいた推定値です。地域や時期により変動します。
                              </p>
                            </div>
                          )}

                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-widest text-emerald-600 mb-4 flex items-center gap-2">
                              <div className="w-1 h-4 bg-emerald-600 rounded-full" />
                              Ingredients ({servings}人前)
                            </h4>
                            <ul className="space-y-3">
                              {recipe.ingredients.map((item, i) => (
                                <li key={i} className="text-stone-700 flex items-start gap-2 text-sm">
                                  <span className="text-emerald-500 mt-1">•</span>
                                  {item}
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="bg-amber-50/50 p-6 rounded-3xl border border-amber-100">
                            <h4 className="text-xs font-bold uppercase tracking-widest text-amber-700 mb-4 flex items-center gap-2">
                              <Star size={14} className="fill-amber-700" />
                              Salt Reduction Tips
                            </h4>
                            <ul className="space-y-4">
                              {recipe.saltReductionTips.map((tip, i) => (
                                <li key={i} className="text-stone-700 text-xs leading-relaxed italic">
                                  {tip}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="md:col-span-2 space-y-8">
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-widest text-emerald-600 mb-6 flex items-center gap-2">
                              <div className="w-1 h-4 bg-emerald-600 rounded-full" />
                              Instructions
                            </h4>
                            <div className="space-y-8">
                              {recipe.steps.map((step, i) => (
                                <div key={i} className="flex gap-6">
                                  <span className="text-4xl serif italic text-stone-200 font-bold leading-none">{String(i + 1).padStart(2, '0')}</span>
                                  <p className="text-stone-700 leading-relaxed pt-1">{step}</p>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* YouTube Links */}
                          <div className="pt-8 border-t border-stone-100 space-y-6">
                            <div className="flex flex-col gap-4">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <h4 className="text-xs font-bold uppercase tracking-widest text-stone-400 flex items-center gap-2">
                                  <Search size={14} />
                                  YouTubeで作り方を探す
                                </h4>
                                <a 
                                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent((recipe.searchKeywords?.join(" ") || recipe.title) + " 作り方")}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-3 text-sm font-bold text-white bg-red-600 hover:bg-red-700 transition-all px-6 py-3 rounded-2xl shadow-lg shadow-red-100"
                                >
                                  <ArrowRight size={18} />
                                  YouTubeで検索結果を見る
                                </a>
                              </div>
                              
                              {recipe.searchKeywords && recipe.searchKeywords.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                  {recipe.searchKeywords.map((keyword, i) => (
                                    <span 
                                      key={i} 
                                      className="text-[10px] text-stone-500 bg-stone-100 px-2 py-0.5 rounded-md border border-stone-200"
                                    >
                                      #{keyword}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Footer / Mobile Nav */}
      <footer className="mt-20 py-12 border-t border-stone-100 text-center">
        <p className="text-stone-400 text-xs tracking-widest uppercase">© 2024 Salt-Reduced Fridge Recipes</p>
      </footer>
    </div>
  );
}
