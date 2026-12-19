/**
 * jest.setup.js — AsyncStorage-এর native mock (টেস্টে)।
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
