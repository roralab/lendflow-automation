import { test as base, expect, type Page } from '@playwright/test';

import { CustomerWeb } from '@/shared-page-objects';

type PageClasses = Record<string, new (page: Page) => unknown>;
type PageObjects<T extends PageClasses> = { [K in keyof T]: InstanceType<T[K]> };

// Instantiates every page class that a web app's index.ts exports.
function createPages<T extends PageClasses>(page: Page, classes: T): PageObjects<T> {
    return Object.fromEntries(
        Object.entries(classes).map(([name, PageClass]) => [name, new PageClass(page)]),
    ) as PageObjects<T>;
}

type UIFixture = {
    ui: {
        CustomerWeb: PageObjects<typeof CustomerWeb>;
    };
};

export const test = base.extend<UIFixture>({
    ui: async ({ page }, use) => {
        await use({
            CustomerWeb: createPages(page, CustomerWeb),
        });
    },
});

export { expect };
