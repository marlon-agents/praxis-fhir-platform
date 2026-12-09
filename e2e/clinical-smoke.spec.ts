import { test, expect } from '@playwright/test';

test.describe('@smoke Sitzung Clinical Psychotherapy Platform', () => {
  test('@smoke loads in German by default and toggles DE <-> EN', async ({ page }) => {
    await page.goto('/');

    // Brand and core tabs visible on initial German load
    await expect(page.getByText(/Sitzung/i).first()).toBeVisible();
    await expect(page.getByTestId('tab-clinical')).toBeVisible();
    await expect(page.getByTestId('tab-telemedicine')).toBeVisible();
    await expect(page.getByTestId('tab-ai')).toBeVisible();
    await expect(page.getByTestId('tab-bots')).toBeVisible();

    const initialTabTextDe = (await page.getByTestId('tab-telemedicine').innerText()).trim();

    // Switch to English
    await page.getByTestId('lang-toggle-en').click();
    await expect(page.getByTestId('tab-telemedicine')).toContainText(/Telemedicine/i);

    // Switch back to German
    await page.getByTestId('lang-toggle-de').click();
    await expect(page.getByTestId('tab-telemedicine')).toHaveText(initialTabTextDe);
  });

  test('@smoke creates a new FHIR Patient via PatientFormDialog and updates the table', async ({
    page,
  }) => {
    await page.goto('/');

    const uniqueSuffix = Date.now().toString().slice(-4);
    const familyName = `Testpatient${uniqueSuffix}`;

    await page.getByTestId('open-new-patient-btn').click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Fill patient fields by input name matching createPatientSchema
    await dialog.locator('input[name="givenName"]').fill('Clara');
    await dialog.locator('input[name="familyName"]').fill(familyName);
    await dialog.locator('input[name="birthDate"]').fill('1992-07-14');
    await dialog.locator('input[name="email"]').fill(`clara.${uniqueSuffix}@beispiel.de`);
    await dialog.locator('input[name="insuranceNumber"]').fill(`A98765${uniqueSuffix}`);

    // Ensure DSGVO consent checkbox is checked
    const consentCheckbox = dialog.locator('input[type="checkbox"]').first();
    if (!(await consentCheckbox.isChecked())) {
      await consentCheckbox.check();
    }

    await page.getByTestId('patient-submit-btn').click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText(familyName).first()).toBeVisible();
  });

  test('@smoke launches a Telemedicine session and switches to RED Medical KBV provider', async ({
    page,
  }) => {
    await page.goto('/');

    await page.getByTestId('tab-telemedicine').click();
    await expect(page.getByTestId('launch-video-btn')).toBeVisible();

    // Launch default provider (Twilio mock)
    await page.getByTestId('launch-video-btn').click();
    const sessionResult = page.getByTestId('video-session-result');
    await expect(sessionResult).toBeVisible();
    await expect(sessionResult).toContainText(/twilio/i);

    // Switch to RED Medical provider and relaunch
    await page.getByTestId('provider-option-red').click();

    await page.getByTestId('launch-video-btn').click();
    await expect(sessionResult).toBeVisible();
    await expect(sessionResult).toContainText(/red/i);
    await expect(sessionResult).toContainText(/kbv/i);
  });

  test('@smoke runs Gemini EU clinical summary and displays PHI redaction badge', async ({
    page,
  }) => {
    await page.goto('/');

    await page.getByTestId('tab-ai').click();
    await expect(page.getByTestId('ai-summarize-btn')).toBeVisible();

    await page.getByTestId('ai-summarize-btn').click();

    const redactionBadge = page.getByTestId('ai-redaction-badge');
    await expect(redactionBadge).toBeVisible();
    await expect(redactionBadge).toContainText(/\d+/);
  });

  test('@smoke executes Medplum Bot 04-claim-generator from Bots console', async ({ page }) => {
    await page.goto('/');

    await page.getByTestId('tab-bots').click();
    const runClaimBotBtn = page.getByTestId('run-bot-04-claim-generator');
    await expect(runClaimBotBtn).toBeVisible();

    await runClaimBotBtn.click();

    // Verify bot execution feedback card renders with bot ID and summary
    const executionResult = page.getByTestId('bot-execution-result');
    await expect(executionResult).toBeVisible();
    await expect(executionResult).toContainText('04-claim-generator');
  });

  test('@smoke opens Patient Karteikarte drawer with 1-click video and GOP/EBM billing', async ({
    page,
  }) => {
    await page.goto('/');

    // Click Hannah Keller row to open lateral Karteikarte
    await page.getByTestId('patients-table').getByText('Hannah Keller').click();

    const drawer = page.getByTestId('patient-karteikarte-drawer');
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText('Hannah Keller');

    // Launch video directly from Karteikarte
    await page.getByTestId('karteikarte-video-btn').click();
    await expect(page.getByTestId('karteikarte-video-result')).toBeVisible();

    // Document & bill 1-click session from Karteikarte
    await page
      .getByTestId('karteikarte-note-input')
      .fill('Verlaufskontrolle Schlafhygiene und Expositionstraining.');
    await page.getByTestId('karteikarte-bill-btn').click();

    await expect(drawer).toContainText('Verlaufskontrolle Schlafhygiene');
  });
});
