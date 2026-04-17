/**
 * Centralized helpers for currency conversion, ROI calculation, and common operations
 * This prevents code duplication and ensures consistency across the app
 */

/**
 * Convert centavos to reais
 * @param centavos Value in centavos (1/100 of real)
 * @returns Value in reais
 */
export function centavosToReais(centavos: number | null | undefined): number {
  if (!centavos) return 0;
  return Number(centavos) / 100;
}

/**
 * Convert reais to centavos
 * @param reais Value in reais
 * @returns Value in centavos
 */
export function reaisToCentavos(reais: number): number {
  return Math.round(reais * 100);
}

/**
 * Calculate ROI (Return on Investment)
 * @param profit Profit in reais
 * @param investment Investment in reais
 * @returns ROI percentage (0-100)
 */
export function calculateROI(profit: number, investment: number): number {
  if (investment <= 0) return 0;
  return Math.round((profit / investment) * 100 * 100) / 100; // 2 decimal places
}

/**
 * Calculate ROAS (Return on Ad Spend)
 * @param revenue Revenue in reais
 * @param adSpend Ad spend in reais
 * @returns ROAS multiplier (e.g., 3.5x)
 */
export function calculateROAS(revenue: number, adSpend: number): number {
  if (adSpend <= 0) return 0;
  return Math.round((revenue / adSpend) * 100) / 100;
}

/**
 * Calculate profit margin percentage
 * @param profit Profit in reais
 * @param revenue Revenue in reais
 * @returns Margin percentage (0-100)
 */
export function calculateMarginPercentage(profit: number, revenue: number): number {
  if (revenue <= 0) return 0;
  return Math.round((profit / revenue) * 100 * 100) / 100; // 2 decimal places
}

/**
 * Format currency for display
 * @param value Value in reais
 * @returns Formatted string (e.g., "R$ 1.234,56")
 */
export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

/**
 * Calculate average value
 * @param total Total value
 * @param count Number of items
 * @returns Average value
 */
export function calculateAverage(total: number, count: number): number {
  if (count <= 0) return 0;
  return Math.round((total / count) * 100) / 100;
}

/**
 * Fuzzy string matching using Levenshtein distance
 * @param str1 First string
 * @param str2 Second string
 * @returns Similarity score (0-100)
 */
export function calculateSimilarity(str1: string, str2: string): number {
  const s1 = str1.toLowerCase().trim();
  const s2 = str2.toLowerCase().trim();
  
  if (s1 === s2) return 100;
  if (!s1 || !s2) return 0;
  
  const distance = getEditDistance(s1, s2);
  const maxLength = Math.max(s1.length, s2.length);
  
  return Math.round(((maxLength - distance) / maxLength) * 100);
}

/**
 * Calculate Levenshtein distance between two strings
 * @param str1 First string
 * @param str2 Second string
 * @returns Edit distance
 */
export function getEditDistance(str1: string, str2: string): number {
  const matrix: number[][] = [];
  
  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i];
  }
  
  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  
  return matrix[str2.length][str1.length];
}
