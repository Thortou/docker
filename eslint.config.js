import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

/**
 * Layer boundary enforcement.
 *
 * The dependency arrow points inward only:
 *   presentation -> application -> domain
 *   infrastructure -> domain
 * Nothing depends on infrastructure except the module composition root
 * (`src/modules/<name>/<name>.module.ts`), which is exempt by design.
 */
const FRAMEWORK_IMPORTS = [
  {
    group: ['hono', 'hono/*'],
    message: 'Framework types must not leak past the presentation layer.',
  },
  {
    group: ['@prisma/client', '.prisma/*'],
    message: 'Prisma is an infrastructure detail. Depend on the repository interface instead.',
  },
];

const CROSS_MODULE_IMPORTS = [
  {
    group: ['@/modules/*/**'],
    message:
      'Modules must stay independent. Share behaviour through `@/shared` or `@/config`, not through another module.',
  },
  {
    group: ['../../../../**'],
    message: 'Do not reach outside the module with relative paths. Use the `@/` alias.',
  },
];

export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', 'openspec/**', 'prisma/migrations/**', '.husky/**'],
  },

  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,

  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // The "no any" requirement, enforced rather than requested.
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unsafe-assignment': 'error',
      '@typescript-eslint/no-unsafe-member-access': 'error',
      '@typescript-eslint/no-unsafe-call': 'error',
      '@typescript-eslint/no-unsafe-return': 'error',
      '@typescript-eslint/no-unsafe-argument': 'error',

      // async/await hygiene
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/await-thenable': 'error',
      '@typescript-eslint/require-await': 'error',
      '@typescript-eslint/return-await': ['error', 'in-try-catch'],

      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        { allowExpressions: true, allowTypedFunctionExpressions: true },
      ],

      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },

  // ---- Layer boundaries -----------------------------------------------

  {
    files: ['src/modules/*/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...FRAMEWORK_IMPORTS,
            ...CROSS_MODULE_IMPORTS,
            {
              group: ['zod'],
              message: 'The domain validates its own invariants. Zod belongs at the HTTP edge.',
            },
            {
              group: ['**/application/**', '**/infrastructure/**', '**/presentation/**'],
              message: 'Domain is the innermost layer and must not depend on any outer layer.',
            },
          ],
        },
      ],
    },
  },

  {
    files: ['src/modules/*/application/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...FRAMEWORK_IMPORTS,
            ...CROSS_MODULE_IMPORTS,
            {
              group: ['**/infrastructure/**', '**/presentation/**'],
              message:
                'Application may depend on domain only. Depend on the repository interface, not its implementation.',
            },
          ],
        },
      ],
    },
  },

  {
    files: ['src/modules/*/infrastructure/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...CROSS_MODULE_IMPORTS,
            {
              group: ['hono', 'hono/*'],
              message: 'Infrastructure must not depend on the HTTP framework.',
            },
            {
              group: ['**/presentation/**'],
              message: 'Infrastructure must not depend on the presentation layer.',
            },
          ],
        },
      ],
    },
  },

  {
    files: ['src/modules/*/presentation/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...CROSS_MODULE_IMPORTS,
            {
              group: ['@prisma/client', '.prisma/*'],
              message: 'Presentation must never touch Prisma. Call a use case.',
            },
            {
              group: ['**/infrastructure/**'],
              message:
                'Only the module composition root may reference infrastructure. Inject the dependency instead.',
            },
          ],
        },
      ],
    },
  },

  // Shared kernel must not depend on any feature module.
  {
    files: ['src/shared/**/*.ts', 'src/config/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/modules/*/**', '**/modules/**'],
              message: 'The shared kernel must not depend on feature modules.',
            },
          ],
        },
      ],
    },
  },

  // Only src/config/env.ts may read process.env.
  {
    files: ['src/**/*.ts'],
    ignores: ['src/config/env.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message: 'Read configuration from `@/config`, which validates it at startup.',
        },
      ],
    },
  },

  // Tests may use fakes freely and need no return-type ceremony.
  {
    files: ['tests/**/*.ts', '**/*.test.ts'],
    rules: {
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',

      // `expect(p).rejects.toThrow()` is typed as returning void by @types/bun
      // even though `await`ing it is the documented form. The assertions do
      // fire (verified against deliberately-wrong expectations), so keep the
      // await for forward compatibility and stop the rule complaining.
      '@typescript-eslint/await-thenable': 'off',
    },
  },

  // Seed script and config files are plain scripts.
  {
    files: ['prisma/seed.ts'],
    rules: {
      'no-console': 'off',
    },
  },

  {
    files: ['**/*.js', '**/*.mjs'],
    extends: [tseslint.configs.disableTypeChecked],
    rules: {
      '@typescript-eslint/explicit-function-return-type': 'off',
    },
  },

  prettier,
);
