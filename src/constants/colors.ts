// HikAR Color Scheme - Nature inspired
import { POIType, POI_CATEGORY_MAP } from '../types';


export const Colors = {
  // Primary colors
  primary: '#2E7D32', // Forest green
  primaryLight: '#4CAF50',
  primaryDark: '#1B5E20',

  // Accent colors
  accent: '#FF6F00', // Amber/Orange
  accentLight: '#FFA726',

  // Background colors
  background: '#FAFAFA',
  surface: '#FFFFFF',
  
  // Text colors
  textPrimary: '#212121',
  textSecondary: '#757575',
  textLight: '#FFFFFF',

  // Status colors
  success: '#4CAF50',
  warning: '#FF9800',
  error: '#F44336',
  info: '#2196F3',

  // Category colors
  attraction: '#FF9800', // Orange - scenic/natural features
  trail: '#4CAF50',      // Green - navigation
  facility: '#2196F3',   // Blue - infrastructure
  safety: '#F44336',     // Red - hazards/safety
  business: '#FFB300',   // Amber - business/shops/restaurants
} as const;

// Helper to get color by POI type (looks up category)
export function getPOIColor(type: POIType): string {
  const category = POI_CATEGORY_MAP[type];
  return Colors[category as keyof typeof Colors] || Colors.primary;
}
