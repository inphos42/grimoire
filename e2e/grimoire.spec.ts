import { expect, test, type Page } from '@playwright/test';

async function resetBrowserState(page: Page) {
  await page.goto('/');
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase('grimoire_db');
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Aldric Thorne' })).toBeVisible();
}

test.describe('Grimoire E2E user journeys', () => {
  test.beforeEach(async ({ page }) => {
    await resetBrowserState(page);
  });

  test('loads starter character sheet with zero console or page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Aldric Thorne' })).toBeVisible();
    await expect(page.getByText('Hit Points')).toBeVisible();
    await expect(page.getByText('Armor Class')).toBeVisible();
    await expect(page.getByText('Skills (18)')).toBeVisible();
    await expect(page.getByText('Conditions (2024)')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('toggles Dark Codex and Light Parchment themes and persists across reload', async ({
    page,
  }) => {
    const html = page.locator('html');
    await expect(html).toHaveClass(/dark/);

    await page.getByRole('button', { name: 'Dark Codex' }).click();
    await expect(html).not.toHaveClass(/dark/);

    await page.reload();
    await expect(html).not.toHaveClass(/dark/);
    await expect(page.getByRole('button', { name: 'Light Parchment' })).toBeVisible();
  });

  test('applies damage, sets Speed to 0 when Grappled, and restores via 2024 Long Rest', async ({
    page,
  }) => {
    // Arrange & Act: deal 10 damage to Aldric (44 -> 34 HP)
    const hpInput = page.getByLabel('HP adjustment amount');
    await hpInput.fill('10');
    await page.getByRole('button', { name: 'Damage', exact: true }).click();
    await expect(page.getByText('34', { exact: true }).first()).toBeVisible();

    // Grappled forces Speed to 0 ft
    await page.getByRole('button', { name: /Grappled/i }).click();
    await expect(page.getByText('0', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Grappled').first()).toBeVisible();

    // Long Rest restores HP to 49
    await page.getByRole('button', { name: 'Long Rest' }).click();
    await expect(page.getByRole('dialog', { name: /Long Rest/i })).toBeVisible();
    await page.getByRole('button', { name: 'Take Long Rest' }).click();
    await expect(page.getByText('49', { exact: true }).first()).toBeVisible();
  });

  test('rolls custom 4d6kh3 expression inside the Dice Tray and records history', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Open Dice Tray' }).click();
    const tray = page.getByRole('dialog', { name: 'Dice Tray' });
    await expect(tray).toBeVisible();

    await tray.getByLabel('Dice expression').fill('4d6kh3');
    await tray.getByRole('button', { name: 'Roll', exact: true }).click();

    await expect(tray.getByText('Custom Roll').first()).toBeVisible();
    await expect(tray.getByText(/4d6kh3/).first()).toBeVisible();
    await expect(page.getByRole('status').first()).toBeVisible();
  });

  test('attaches a spell from Library compendium and displays it in Spells tab', async ({
    page,
  }) => {
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Library' }).click();
    await page.getByPlaceholder('Search compendium...').fill('Healing Word');
    await page.getByRole('button', { name: '+ Attach' }).first().click();

    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Spells' }).click();
    await expect(page.getByText('Healing Word').first()).toBeVisible();
  });

  test('auto-detects and imports Fight Club 5e XML sample character after preview', async ({
    page,
  }) => {
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Library' }).click();
    await page.getByRole('button', { name: 'Fight Club Hero XML' }).click();

    await expect(page.getByText('Fight Club 5e XML (Character)')).toBeVisible();
    await expect(page.getByText('Ready to import 1 character(s):')).toBeVisible();
    await expect(page.getByText(/Vespera Dawn\s*\(Lvl/)).toBeVisible();

    await page.getByRole('button', { name: 'Confirm Import' }).click();
    await expect(page.getByRole('heading', { name: 'Vespera Dawn' })).toBeVisible();
  });

  test('renders mobile bottom navigation bar cleanly at 390x844', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileNav = page.getByLabel('Mobile navigation');
    await expect(mobileNav).toBeVisible();
    await expect(mobileNav.getByRole('button')).toHaveCount(6);
    await expect(page.getByLabel('Primary navigation')).toBeHidden();
  });

  test('adds a multiclass in Edit Profile with prerequisite warning, combined Hit Dice, and auto 2024 spell slots', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Edit Profile' }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit Profile' });
    await expect(dialog).toBeVisible();

    await dialog.getByRole('button', { name: 'Add Class' }).click();
    await dialog.getByLabel('Class 2 name').fill('Paladin');
    await dialog.getByLabel('Class 2 level').fill('2');

    // Aldric has CHA 11, so 2024 multiclass prerequisite warning appears
    await expect(dialog.getByText(/Paladin: requires STR 13 & CHA 13/)).toBeVisible();
    // Both Fighter (5) and Paladin (2) use d10 => 7/7 d10, Caster Lvl 1 (ceil(2/2))
    await expect(dialog.getByText(/Total Lvl 7 · PB \+3 · Hit Dice 7\/7 d10 · Caster Lvl 1/)).toBeVisible();

    await dialog.getByRole('button', { name: 'Save Changes' }).click();

    await expect(page.getByText(/Fighter 5 \(Battle Master\) \/ Paladin 2 · Level 7/)).toBeVisible();
    await expect(page.getByText('7/7 d10')).toBeVisible();

    // Auto-calculated 2024 Caster Level 1 provides 2 Level 1 spell slots
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Spells' }).click();
    await expect(page.getByLabel('Level 1 slot 1')).toBeVisible();
    await expect(page.getByLabel('Level 1 slot 2')).toBeVisible();
  });

  test('creates a new character via the Guided Character Creator wizard', async ({ page }) => {
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Library' }).click();
    await page.getByRole('button', { name: 'New Character' }).click();

    const wizard = page.getByRole('dialog', { name: 'Guided Character Creator' });
    await expect(wizard).toBeVisible();

    // Step 1: Basics
    await wizard.getByLabel('Character Name').fill('Sera Vale');
    await wizard.getByLabel('Starting Level').fill('3');
    await wizard.getByRole('button', { name: 'Next' }).click();

    // Step 2: Species (pick Elf -> Wood Elf for 35 ft speed)
    await wizard.getByRole('button', { name: /^Elf/ }).click();
    await wizard.getByRole('button', { name: /^Wood Elf/ }).click();
    await expect(wizard.getByText(/Speed 35 ft/)).toBeVisible();
    await wizard.getByRole('button', { name: 'Next' }).click();

    // Step 3: Background
    await wizard.getByRole('button', { name: /^Sage/ }).click();
    await wizard.getByRole('button', { name: 'Next' }).click();

    // Step 4: Class (pick Wizard)
    await wizard.getByRole('button', { name: /^Wizard/ }).click();
    await wizard.getByRole('button', { name: 'Evoker' }).click();
    await wizard.getByRole('button', { name: 'Next' }).click();

    // Step 5: Abilities (switch to Point Buy)
    await wizard.getByRole('button', { name: 'Point Buy' }).click();
    await expect(wizard.getByText(/Points: \d+ \/ 27 left/)).toBeVisible();
    await wizard.getByRole('button', { name: 'Next' }).click();

    // Step 6: Review & Create
    await expect(wizard.getByText('Sera Vale')).toBeVisible();
    await expect(wizard.getByText(/Wizard 3 \(Evoker\)/)).toBeVisible();
    await wizard.getByRole('button', { name: 'Create Character' }).click();

    await expect(page.getByRole('heading', { name: 'Sera Vale' })).toBeVisible();
    await expect(page.getByText(/Elf \(Wood Elf\) · Wizard 3 \(Evoker\) · Level 3/)).toBeVisible();
  });

  test('levels up Aldric with the interactive Level-Up Picker preview', async ({ page }) => {
    await page.getByRole('button', { name: 'Level Up' }).click();
    const modal = page.getByRole('dialog', { name: /Level Up · Aldric Thorne/ });
    await expect(modal).toBeVisible();
    await expect(modal.getByText(/Level 5 → 6/)).toBeVisible();
    await expect(modal.getByText('Fighter 6: Ability Score Improvement')).toBeVisible();

    await modal.getByRole('button', { name: 'Apply Level Up' }).click();

    await expect(page.getByText(/Fighter 6 \(Battle Master\) · Level 6/)).toBeVisible();
    await expect(page.getByText('6/6 d10')).toBeVisible();
  });

  test('supports per-character Heroic Inspiration stacks (max 3), Long Rest stacking, and Spend Insp reroll banner button', async ({
    page,
  }) => {
    // Enable max 3 house rule for Aldric (Human, starts with 1 Heroic Insp)
    await page.getByRole('button', { name: 'Edit Profile' }).click();
    const edit = page.getByRole('dialog', { name: 'Edit Profile' });
    await edit.getByLabel('Heroic Inspiration Max').selectOption('3');
    await edit.getByRole('button', { name: 'Save Changes' }).click();

    await expect(page.getByText('1/3')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Heroic Inspiration stacks' }).getByRole('button')).toHaveCount(3);

    // Long Rest stacks +1 for Human (Resourceful): 1/3 -> 2/3
    await page.getByRole('button', { name: 'Long Rest' }).click();
    await page.getByRole('button', { name: 'Take Long Rest' }).click();
    await expect(page.getByText('2/3')).toBeVisible();

    // Roll Initiative -> spend 1 Heroic Insp directly from Roll Banner -> 1/3
    await page.getByRole('button', { name: /Initiative/i }).click();
    const banner = page.getByRole('status').filter({ hasText: 'Spend Insp to Reroll' });
    await expect(banner).toBeVisible();
    await expect(banner.getByText('Heroic Insp available: 2')).toBeVisible();
    await banner.getByRole('button', { name: 'Spend Insp to Reroll' }).click();

    await expect(page.getByText('1/3')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: '(Insp)' })).toBeVisible();
  });

  test('adds a built-in companion on Companions tab, tracks damage, rolls attack, and heals on Long Rest', async ({
    page,
  }) => {
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Companions' }).click();
    await expect(page.getByRole('heading', { name: 'Companions', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Add Preset / Creature' }).click();
    const modal = page.getByRole('dialog', { name: 'Add Companion or Creature' });
    await modal.getByRole('button', { name: /^Mastiff/ }).click();

    await expect(page.getByRole('heading', { name: 'Mastiff' })).toBeVisible();
    await expect(page.getByText('5 / 5')).toBeVisible();

    // Deal 3 damage: 5 -> 2
    await page.getByLabel('Mastiff HP adjustment').fill('3');
    await page.getByRole('button', { name: 'Dmg', exact: true }).click();
    await expect(page.getByText('2 / 5')).toBeVisible();

    // Roll Mastiff's Bite attack
    await page.getByRole('button', { name: 'Roll Mastiff Bite hit' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Mastiff Bite Hit' })).toBeVisible();

    // Long Rest restores Mastiff HP to 5 / 5
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Sheet' }).click();
    await page.getByRole('button', { name: 'Long Rest' }).click();
    await page.getByRole('button', { name: 'Take Long Rest' }).click();

    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Companions' }).click();
    await expect(page.getByText('5 / 5')).toBeVisible();
  });

  test('attaches a Monster from Library directly to the Companions tab', async ({ page }) => {
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Library' }).click();
    await page.getByPlaceholder('Search compendium...').fill('Owlbear');
    await page.getByRole('button', { name: '+ Attach' }).first().click();

    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Companions' }).click();
    await expect(page.getByRole('heading', { name: 'Owlbear' })).toBeVisible();
    await expect(page.getByText('59 / 59')).toBeVisible();
  });

  test('organizes inventory into nested bags with Bag of Holding weight exclusion', async ({
    page,
  }) => {
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Gear' }).click();

    // Add Bag of Holding preset
    await page.getByRole('button', { name: 'Add Bag' }).click();
    const bagDialog = page.getByRole('dialog', { name: 'Add Bag or Container' });
    await bagDialog.getByRole('button', { name: /Bag of Holding/ }).click();
    await bagDialog.getByRole('button', { name: 'Save Bag' }).click();
    await expect(page.getByRole('heading', { name: 'Bag of Holding' })).toBeVisible();

    // Add a heavy item inside Bag of Holding (100 lb)
    await page.getByRole('button', { name: 'Add item to Bag of Holding' }).click();
    const itemDialog = page.getByRole('dialog', { name: 'Inventory Item' });
    await itemDialog.getByLabel('Item Name').fill('Iron Statue');
    await itemDialog.getByLabel('Weight (lb each)').fill('100');
    await itemDialog.getByRole('button', { name: 'Save Item' }).click();

    // Bag of Holding tracks raw contents (100 / 500 lb) and excludes the 100 lb from carried capacity
    await expect(page.getByText('Contents: 100 / 500 lb')).toBeVisible();
    await expect(page.getByText('100 lb excluded')).toBeVisible();

    // Add a nested Pouch inside Bag of Holding
    await page.getByRole('button', { name: 'Add sub-bag inside Bag of Holding' }).click();
    const subBagDialog = page.getByRole('dialog', { name: 'Add Bag or Container' });
    await subBagDialog.getByRole('button', { name: /Pouch/ }).click();
    await subBagDialog.getByRole('button', { name: 'Save Bag' }).click();
    await expect(page.getByRole('heading', { name: 'Pouch' })).toBeVisible();

    // Deleting Bag of Holding promotes Iron Statue and Pouch to On Person instead of deleting them
    await page.getByRole('button', { name: 'Delete Bag of Holding' }).click();
    await expect(page.getByRole('heading', { name: 'Bag of Holding' })).toHaveCount(0);
    await expect(page.getByText('Iron Statue')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pouch' })).toBeVisible();
  });

  test('uploads and imports 127KB Game Master 5e XML (Lily Oda Timbers) with embedded portrait without freezing', async ({
    page,
  }) => {
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Library' }).click();
    await page
      .locator('input[type="file"]')
      .setInputFiles('public/assets/aistudio/Lily_Oda_Timbers_GM-1_f816f14e.xml');

    await expect(page.getByText('Game Master 5e XML (Characters)')).toBeVisible();
    await expect(page.getByText(/Loaded.*Lily_Oda_Timbers_GM-1/)).toBeVisible();
    await expect(page.getByText('Ready to import 1 character(s):')).toBeVisible();
    await expect(page.getByText(/Lily Oda Timbers\s*\(Lvl 2/)).toBeVisible();

    // Textarea must stay empty so huge base64 portrait does not lag the DOM
    await expect(page.locator('textarea').first()).toHaveValue('');

    // Preview portrait should decode from raw base64 into a valid JPEG data URL
    const previewImg = page.locator('img[alt="Lily Oda Timbers"]');
    await expect(previewImg).toBeVisible();
    await expect
      .poll(async () => previewImg.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);

    await page.getByRole('button', { name: 'Confirm Import' }).click();
    await expect(page.getByRole('heading', { name: 'Lily Oda Timbers' })).toBeVisible();
    await expect(page.getByText(/Sorcerer 2/)).toBeVisible();
    await expect(page.getByText('HP 4/18')).toBeVisible();
    await expect(page.getByText('2/2 d6')).toBeVisible();
    const sheetImg = page.locator('main img[alt="Lily Oda Timbers"]');
    await expect(sheetImg).toBeVisible();
    await expect
      .poll(async () => sheetImg.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  });

  test('imports Compendium XML monster, adds it directly from Companions picker, and saves custom companion to Compendium', async ({
    page,
  }) => {
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Library' }).click();
    await page.getByRole('button', { name: 'Compendium XML' }).click();
    await expect(page.getByText('Fight Club 5e XML (Compendium)')).toBeVisible();
    await page.getByRole('button', { name: 'Confirm Import' }).click();

    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Companions' }).click();
    await page.getByRole('button', { name: 'Add Preset / Creature' }).click();
    const modal = page.getByRole('dialog', { name: 'Add Companion or Creature' });
    await modal.getByRole('button', { name: /^Compendium \(/ }).click();
    await modal.getByRole('button', { name: /^Cinder Stalker/ }).click();

    await expect(page.getByRole('heading', { name: 'Cinder Stalker' })).toBeVisible();
    await expect(page.getByText('68 / 68')).toBeVisible();
    await expect(page.getByText('Ember Claw')).toBeVisible();
    await page.getByRole('button', { name: 'Roll Cinder Stalker Ember Claw hit' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Cinder Stalker Ember Claw Hit' })).toBeVisible();

    // Save custom companion back to Library Compendium
    await page.getByRole('button', { name: 'Add Preset / Creature' }).click();
    const modal2 = page.getByRole('dialog', { name: 'Add Companion or Creature' });
    await modal2.getByRole('button', { name: /^Presets \(/ }).click();
    await modal2.getByRole('button', { name: /^Owl\s/ }).click();
    await expect(page.getByRole('heading', { name: 'Owl', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Save Owl to Compendium' }).click();

    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Library' }).click();
    await page.getByPlaceholder('Search compendium...').fill('Owl');
    await expect(page.getByText('Custom Companion').first()).toBeVisible();
  });

  test('removes all player characters after confirmation, persists empty roster on reload, and restores starter', async ({
    page,
  }) => {
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Library' }).click();
    await page.getByRole('button', { name: 'Remove All' }).click();

    const dialog = page.getByRole('dialog', { name: 'Remove All Characters?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByText('Aldric Thorne').first()).toBeVisible();

    await page.getByRole('button', { name: 'Remove All' }).click();
    await page
      .getByRole('dialog', { name: 'Remove All Characters?' })
      .getByRole('button', { name: 'Remove All Characters' })
      .click();

    await expect(page.getByText('No characters in your roster')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export JSON' })).toBeDisabled();

    // Reloading must preserve the empty roster instead of resurrecting the starter hero
    await page.reload();
    await expect(page.getByText('No characters in your roster')).toBeVisible();
    await expect(page.getByText('No active character')).toBeVisible();

    // Visiting Sheet shows clean recovery card
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Sheet' }).click();
    await expect(page.getByRole('heading', { name: 'No characters yet' })).toBeVisible();
    await page.getByRole('button', { name: 'Restore Starter' }).click();
    await expect(page.getByRole('heading', { name: 'Aldric Thorne' })).toBeVisible();

    // Individual delete button on the last character must also be enabled and work
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Library' }).click();
    const deleteLastBtn = page.getByRole('button', { name: 'Delete Aldric Thorne' });
    await expect(deleteLastBtn).toBeEnabled();
    await deleteLastBtn.click();
    await expect(page.getByText('No characters in your roster')).toBeVisible();
    await page.reload();
    await expect(page.getByText('No characters in your roster')).toBeVisible();
  });

  test('diffs and adds missing features from Edit Profile (with Escape closing only inner modal) and Combat tab', async ({
    page,
  }) => {
    // Open Edit Profile on Aldric Thorne (Fighter 5) and launch Find Missing Features
    await page.getByRole('button', { name: 'Edit Profile' }).click();
    const editDialog = page.getByRole('dialog', { name: 'Edit Profile' });
    await expect(editDialog).toBeVisible();
    await editDialog.getByRole('button', { name: 'Find Missing Features' }).click();

    const missingDialog = page.getByRole('dialog', { name: 'Find Missing Features' });
    await expect(missingDialog).toBeVisible();

    // Escape must close only the inner Find Missing Features dialog, keeping Edit Profile open
    await page.keyboard.press('Escape');
    await expect(missingDialog).toBeHidden();
    await expect(editDialog).toBeVisible();

    // Re-open, select only Second Wind, apply to draft, and save Edit Profile
    await editDialog.getByRole('button', { name: 'Find Missing Features' }).click();
    await expect(missingDialog).toBeVisible();
    await missingDialog.getByRole('button', { name: 'Clear' }).click();
    await missingDialog.getByPlaceholder('Search missing features, traits, or feats...').fill('Second Wind');
    await missingDialog.getByRole('button', { name: /^Second Wind\s/ }).click();
    await missingDialog.getByRole('button', { name: 'Add 1 Selected' }).click();
    await expect(missingDialog).toBeHidden();

    await editDialog.getByRole('button', { name: 'Save Changes' }).click();
    await expect(editDialog).toBeHidden();

    // Verify Second Wind is now on the Combat tab, then add Action Surge directly from Combat -> Find Missing
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Combat' }).click();
    await expect(page.getByText('Second Wind', { exact: true }).first()).toBeVisible();

    await page.getByRole('button', { name: 'Find Missing' }).click();
    await expect(missingDialog).toBeVisible();
    await missingDialog.getByRole('button', { name: 'Clear' }).click();
    // Second Wind must no longer be listed as missing (Tactical Mind still mentions it in its text)
    await missingDialog.getByPlaceholder('Search missing features, traits, or feats...').fill('Second Wind');
    await expect(missingDialog.getByRole('button', { name: /^Second Wind\s/ })).toBeHidden();

    await missingDialog.getByPlaceholder('Search missing features, traits, or feats...').fill('Action Surge');
    await missingDialog.getByRole('button', { name: /^Action Surge\s/ }).click();
    await missingDialog.getByRole('button', { name: 'Add 1 Selected' }).click();
    await expect(missingDialog).toBeHidden();
    await expect(page.getByText('Action Surge', { exact: true }).first()).toBeVisible();
  });

  test('browses built-in SRD 5.2 compendium with pagination, CC-BY-4.0 attribution, and attaches SRD spell & monster', async ({
    page,
  }) => {
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Library' }).click();
    // Wait for lazy-loaded SRD 5.2 chunk to merge
    await expect(page.getByRole('heading', { name: /Compendium \(1\d{3}\)/ })).toBeVisible();
    await expect(page.getByText(/System Reference Document 5\.2/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Show more \(\d+ remaining\)/ })).toBeVisible();

    // Verify contextual compendium sub-filters (Spells level, Classes subclasses, Monsters CR)
    const mainArea = page.getByRole('main');
    await mainArea.getByRole('button', { name: 'Spells', exact: true }).click();
    await mainArea.getByLabel('Filter spells by level').selectOption('3');
    await mainArea.getByPlaceholder('Search compendium...').fill('Fireball');
    await expect(mainArea.getByText('Fireball').first()).toBeVisible();
    await mainArea.getByPlaceholder('Search compendium...').fill('');
    await mainArea.getByLabel('Filter spells by level').selectOption('all');

    await mainArea.getByRole('button', { name: 'Classes', exact: true }).click();
    await mainArea.getByLabel('Filter base classes or subclasses').selectOption('subclass');
    await expect(mainArea.getByText('Champion').first()).toBeVisible();
    await mainArea.getByRole('button', { name: 'All', exact: true }).click();

    // Search and attach SRD spell Magic Missile
    await page.getByPlaceholder('Search compendium...').fill('Magic Missile');
    await page.getByRole('button', { name: '+ Attach' }).first().click();
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Spells' }).click();
    await expect(page.getByText('Magic Missile').first()).toBeVisible();

    // Spawn an SRD monster in Companions picker & verify modal locks background scroll
    await page.getByLabel('Primary navigation').getByRole('button', { name: 'Companions' }).click();
    await page.getByRole('button', { name: 'Add Preset / Creature' }).click();
    const modal = page.getByRole('dialog', { name: 'Add Companion or Creature' });
    await expect(modal).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    await modal.getByRole('button', { name: /^Compendium \(3\d{2}\)/ }).click();
    await modal.getByPlaceholder(/Search owl/).fill('Aboleth');
    await modal.getByRole('button', { name: /^Aboleth/ }).click();
    await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('');
    await expect(page.getByRole('heading', { name: 'Aboleth' })).toBeVisible();
    await expect(page.getByText('150 / 150')).toBeVisible();
  });
});


