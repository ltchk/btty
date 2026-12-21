module.exports = {
  rootDir: __dirname,
  testEnvironment: 'node',
  testMatch: ['<rootDir>/libraries/btty/test/**/*.spec.ts'],
  // Production type checking remains part of the full Nest/Next build. These
  // isolated policy tests must not load the entire monorepo's type graph.
  transform: { '^.+\\.tsx?$': ['ts-jest', { tsconfig: { module: 'commonjs', target: 'ES2021', esModuleInterop: true, isolatedModules: true } }] },
  moduleNameMapper: { '^@gitroom/frontend/(.*)$': '<rootDir>/apps/frontend/src/$1', '^@gitroom/helpers/(.*)$': '<rootDir>/libraries/helpers/src/$1', '^@btty/(.*)$': '<rootDir>/libraries/btty/src/$1' },
  clearMocks: true,
};
