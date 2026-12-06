import { expect, type Page, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

async function createMember(page: Page, name: string): Promise<string> {
  const email = `pw-${randomUUID()}@example.com`;

  await page.goto('/members');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Create member' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();

  return email;
}

test('an operator creates a member, records a purchase and redeems points', async ({
  page,
}) => {
  await createMember(page, 'Playwright Member');
  const balance = page.getByTestId('balance');
  await expect(balance).toHaveText('0 points');

  const orderId = `order-${randomUUID().slice(0, 8)}`;
  await page.getByLabel('Order number').fill(orderId);
  await page.getByLabel('Amount (EUR)').fill('50.00');
  await page.getByRole('button', { name: 'Record purchase' }).click();
  await expect(balance).toHaveText('50 points');

  await page.getByLabel('Reward').fill('coffee');
  await page.getByLabel('Points', { exact: true }).fill('20');
  await page.getByRole('button', { name: 'Redeem' }).click();
  await expect(balance).toHaveText('30 points');

  const ledger = page.getByRole('table');
  await expect(ledger.getByRole('row')).toHaveCount(3); // header + 2 entries
  await expect(ledger).toContainText('−20');
  await expect(
    page.getByText(`Order ${orderId}: €50.00, +50 points`),
  ).toBeVisible();
});

test('redeeming more than the balance shows an error and keeps the input', async ({
  page,
}) => {
  await createMember(page, 'Low Balance');

  await page.getByLabel('Reward').fill('tv');
  await page.getByLabel('Points', { exact: true }).fill('500');
  await page.getByRole('button', { name: 'Redeem' }).click();

  // Filtered by text: Next.js's route announcer is a role="alert" element too.
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'Not enough points for this reward.' }),
  ).toBeVisible();
  await expect(page.getByLabel('Points', { exact: true })).toHaveValue('500');
  await expect(page.getByTestId('balance')).toHaveText('0 points');
});

test('the member list finds a member by email', async ({ page }) => {
  const email = await createMember(page, 'Searchable Member');

  await page.goto('/members');
  await page.getByLabel('Search members').fill(email.toUpperCase());
  await page.getByRole('button', { name: 'Search' }).click();

  await expect(page).toHaveURL(/search=/);
  await expect(
    page.getByRole('link', { name: 'Searchable Member' }),
  ).toHaveCount(1);
});
