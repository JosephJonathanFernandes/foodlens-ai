/**
 * PremiumCard - Clean, rounded card with subtle shadow
 */
import React from 'react';
import { StyleSheet, View, ViewProps } from 'react-native';

export function PremiumCard({ children, style, ...props }: ViewProps) {
  return (
    <View
      style={[
        styles.card,
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DADAD5',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    overflow: 'hidden',
  },
});
