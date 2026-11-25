import { expect, test } from "@playwright/test";

function overlaps(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

test("criar conta empilha os campos sem sobrepor", async ({ page }) => {
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/cadastro");
    await page.evaluate(() => document.fonts.ready);
    const label = page.getByText("Nome da clínica", { exact: true });
    const confirm = page.getByTestId("signup-confirm");
    const clinic = page.getByTestId("signup-clinic");
    const button = page.getByTestId("signup-submit");
    const icon = page.locator(".signup-field", { has: confirm }).locator(".ms");
    const boxes = {
      label: (await label.boundingBox())!,
      confirm: (await confirm.boundingBox())!,
      clinic: (await clinic.boundingBox())!,
      button: (await button.boundingBox())!,
      icon: (await icon.boundingBox())!,
    };
    expect(boxes.label.y + boxes.label.height).toBeLessThanOrEqual(boxes.clinic.y + 1);
    expect(boxes.clinic.y).toBeGreaterThan(boxes.confirm.y + boxes.confirm.height - 1);
    expect(boxes.button.y).toBeGreaterThanOrEqual(boxes.clinic.y + boxes.clinic.height + 6);
    expect(overlaps(boxes.label, boxes.icon)).toBeFalsy();
    expect(overlaps(boxes.label, boxes.confirm)).toBeFalsy();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${width}px`).toBeLessThanOrEqual(1);
    const look = async (testId: string) => page.getByTestId(testId).evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        height: style.height,
        radius: style.borderRadius,
        border: `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`,
        padding: style.padding,
        background: style.backgroundColor,
      };
    });
    const email = await look("signup-email");
    expect(email.height).toBe("48px");
    expect(email.radius).toBe("10px");
    for (const id of ["signup-name", "signup-password", "signup-confirm", "signup-clinic"]) {
      expect(await look(id), `${id} em ${width}px`).toEqual(email);
    }
    await page.getByTestId("signup-email").focus();
    const emailFocus = await page.getByTestId("signup-email").evaluate((el) => {
      const style = getComputedStyle(el);
      return `${style.borderTopColor}|${style.boxShadow}`;
    });
    for (const id of ["signup-name", "signup-clinic"]) {
      await page.getByTestId(id).focus();
      const focused = await page.getByTestId(id).evaluate((el) => {
        const style = getComputedStyle(el);
        return `${style.borderTopColor}|${style.boxShadow}`;
      });
      expect(focused, `${id} em ${width}px`).toBe(emailFocus);
    }
    const nameIcon = page.locator(".signup-field", { has: page.getByTestId("signup-name") }).locator(".ms");
    const clinicIcon = page.locator(".signup-field", { has: page.getByTestId("signup-clinic") }).locator(".ms");
    await expect(nameIcon).toHaveText("person");
    await expect(clinicIcon).toHaveText("apartment");
    for (const glyph of [nameIcon, clinicIcon]) {
      const box = (await glyph.boundingBox())!;
      expect(box.width).toBeLessThan(32);
      const field = (await glyph.locator("xpath=..").locator("input").boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(field.x);
      expect(box.x).toBeLessThan(field.x + 40);
    }
  }
});
