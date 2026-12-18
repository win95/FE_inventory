// E2E Login + Form Lead (FE 67-68, R2-3).
//
// Stack live: BE 127.0.0.1:8001 (scratch DB) + fake Keycloak 18080 +
// Redis 6380 + FE dev 127.0.0.1:3100. Mật khẩu ngẫu nhiên / token kích
// hoạt đọc từ log email giả của BE (helpers.ts). Mỗi test dùng email
// riêng (DB dùng chung) để không chạm rate limit đăng nhập 5 lần/phút
// của nhau; trong 1 test tối đa 2 lần đăng nhập cùng email.
// Luồng lead dùng dialog header "Nhận dữ liệu" (như lead-otp.spec).
import { expect, test, type Page } from "@playwright/test";
import {
  markLog,
  readActivationSince,
  readNewPasswordSince,
  readOtpSince,
} from "./helpers";

function uniqueEmail(prefix: string): string {
  return `${prefix}+${Date.now()}@example.com`;
}

// Lead qua dialog → OTP từ log → bổ sung brand ở bước 3. Pipeline tạo
// tài khoản lúc verify nên lưu bước 3 sẽ 409 → thông báo tài khoản đã
// tạo. Trả { mark, email } — mark từ trước khi gửi lead nên email kích
// hoạt (gửi lúc verify) cũng đọc được từ mark này.
async function leadViaDialog(page: Page, email: string) {
  await page.goto("/vi");
  await page.getByRole("button", { name: "Nhận dữ liệu" }).first().click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.locator("#lead-popup-name").fill("E2E Auth");
  await page.locator("#lead-popup-company").fill("AWING E2E");
  await page.locator("#lead-popup-email").fill(email);
  await page.locator("#lead-popup-phone").fill("+84901050517");
  await dialog.locator('input[type="checkbox"]').first().check();

  const mark = markLog();
  await dialog.locator('button[type="submit"]').click();

  const otp = page.locator("#lead-popup-otp");
  await expect(otp).toBeVisible({ timeout: 10_000 });
  const code = await readOtpSince(mark);
  await otp.fill(code);
  await dialog.locator('button[type="submit"]').click();

  const brand = page.locator("#lead-popup-profile-brand");
  await expect(brand).toBeVisible({ timeout: 10_000 });
  await brand.fill("E2E Brand");
  await dialog.locator('button[type="submit"]').click();
  await expect(dialog.getByText("Tài khoản đã được tạo")).toBeVisible({
    timeout: 10_000,
  });

  const close = dialog.getByText("Đóng", { exact: true });
  await expect(close).toBeVisible({ timeout: 10_000 });
  await close.click();
  await expect(dialog).toHaveCount(0);
  return { mark, email };
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/vi/signin");
  await page.locator("#signin-email").fill(email);
  await page.locator("#signin-password").fill(password);
  await page.locator("main:visible").locator('button[type="submit"]').click();
}

// Mỗi test tự tạo lead riêng (không chia sẻ email qua biến module:
// Playwright có thể nạp lại file giữa các test nên state module không
// đáng tin). Mỗi test tối đa 2 lần đăng nhập cùng email, dưới giới hạn
// 5 lần/phút của BE.
test("lead -> login bằng mật khẩu ngẫu nhiên -> /account -> logout -> redirect", async ({
  page,
}) => {
  const email = uniqueEmail("e2e-auth1");
  const { mark } = await leadViaDialog(page, email);
  const activation = await readActivationSince(mark);

  await signIn(page, email, activation.password);
  await expect(page).toHaveURL(/\/vi\/account$/, { timeout: 15_000 });
  await expect(page.locator("main:visible")).toContainText(email);
  await expect(page.locator("main:visible")).toContainText("AWING E2E");

  await page.locator("main:visible").getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/vi\/signin/, { timeout: 10_000 });

  await page.goto("/vi/account");
  await expect(page).toHaveURL(/\/vi\/signin\?next=/, { timeout: 10_000 });
});

test("signin sai mật khẩu -> 401 hiển thị đúng", async ({ page }) => {
  const email = uniqueEmail("e2e-auth-wrong");
  await leadViaDialog(page, email);
  await signIn(page, email, "sai-mat-khau-123");
  await expect(page.locator("main:visible")).toContainText(
    "Email hoặc mật khẩu chưa đúng",
    {
      timeout: 10_000,
    },
  );
  await expect(page).toHaveURL(/\/vi\/signin/);
});

test("kích hoạt bằng token trong email -> đặt mật khẩu mới -> tự đăng nhập", async ({
  page,
}) => {
  const email = uniqueEmail("e2e-auth2");
  const { mark } = await leadViaDialog(page, email);
  const activation = await readActivationSince(mark);
  expect(activation.token).not.toBeNull();

  await page.goto(`/vi/account/activate?token=${activation.token}`);
  await expect(page.locator("main:visible")).toContainText(email, { timeout: 10_000 });
  await page.locator("#activate-password").fill("E2e-Moi-123");
  await page.locator("#activate-confirm").fill("E2e-Moi-123");
  await page.locator("main:visible").locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/vi\/account$/, { timeout: 15_000 });
  await expect(page.locator("main:visible")).toContainText(email);

  // Token đã dùng: mở lại link -> 410 USED + form gửi lại.
  await page.goto(`/vi/account/activate?token=${activation.token}`);
  await expect(page.locator("main:visible")).toContainText("đã được dùng", {
    timeout: 10_000,
  });
});

test("đăng ký từ lead (/signup) -> đặt mật khẩu -> tự đăng nhập", async ({
  page,
}) => {
  const email = uniqueEmail("e2e-auth3");
  await leadViaDialog(page, email);
  const leadToken = await page.evaluate(() =>
    window.localStorage.getItem("awing_lead_token"),
  );
  expect(leadToken).not.toBeNull();

  await page.goto(`/vi/signup?token=${encodeURIComponent(leadToken ?? "")}`);
  await page.locator("#signup-password").fill("E2e-Signup-123");
  await page.locator("#signup-confirm").fill("E2e-Signup-123");
  await page.locator("main:visible").locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/vi\/account$/, { timeout: 15_000 });
  await expect(page.locator("main:visible")).toContainText(email);
  // Lead token đã xoá sau khi tạo tài khoản xong.
  const after = await page.evaluate(() =>
    window.localStorage.getItem("awing_lead_token"),
  );
  expect(after).toBeNull();
});

test("quên mật khẩu -> 200 generic -> đăng nhập bằng mật khẩu mới", async ({
  page,
}) => {
  const email = uniqueEmail("e2e-auth-forgot");
  await leadViaDialog(page, email);
  await page.goto("/vi/signin");
  // "Quên mật khẩu?" là <button> chuyển chế độ form (không phải link).
  await page.getByRole("button", { name: "Quên mật khẩu?" }).click();
  await page.locator("#forgot-email").fill(email);
  const mark = markLog();
  await page.locator("main:visible").locator('button[type="submit"]').click();
  await expect(page.locator("main:visible")).toContainText("Nếu tài khoản tồn tại", {
    timeout: 10_000,
  });

  const newPassword = await readNewPasswordSince(mark);
  // "Quay lại đăng nhập" cũng là <button> chuyển chế độ form.
  await page.getByRole("button", { name: "Quay lại đăng nhập" }).click();
  await page.locator("#signin-email").fill(email);
  await page.locator("#signin-password").fill(newPassword);
  await page.locator("main:visible").locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/vi\/account$/, { timeout: 15_000 });
  await expect(page.locator("main:visible")).toContainText(email);
});

test("đăng nhập bằng Keycloak (OIDC) -> header hiện tên -> /account", async ({
  page,
}) => {
  await page.goto("/vi/signin");
  // Full navigation: FE -> fake Keycloak authorize (tự approve) ->
  // callback BE -> /?auth_token= -> AuthSession đổi lấy cookie.
  await page.getByRole("link", { name: "Đăng nhập bằng Keycloak" }).click();
  await expect(page.getByText("OIDC E2E")).toBeVisible({ timeout: 15_000 });
  await page.goto("/vi/account");
  await expect(page).toHaveURL(/\/vi\/account$/, { timeout: 10_000 });
  await expect(page.locator("main:visible")).toContainText("oidc-e2e@example.com");
});
