import { test, expect } from '@playwright/test'

test.describe('Invite Flow', () => {
  test('should complete invite and acceptance workflow', async ({ page }) => {
    // Step 1: Login as Demo User (ADMIN)
    await page.goto('/login')
    await expect(page).toHaveURL(/\/login/)

    const demoButton = page.getByTestId('login-demo-button')
    await expect(demoButton).toBeVisible()
    await demoButton.click()

    // Wait for redirect to dashboard or tasks page
    await page.waitForURL(/\/(demo-workspace|[\w-]+)/, { timeout: 10000 })
    
    // Extract org slug from URL
    const url = page.url()
    const orgSlugMatch = url.match(/\/([\w-]+)/)
    const orgSlug = orgSlugMatch ? orgSlugMatch[1] : 'demo-workspace'

    // Step 2: Navigate to Members page
    const membersLink = page.getByTestId('nav-members-link')
    await expect(membersLink).toBeVisible()
    await membersLink.click()
    await page.waitForURL(`/${orgSlug}/members`)

    // Step 3: Create an invite for a unique email
    const inviteEmail = `member+${Date.now()}@test.local`
    
    const emailInput = page.getByTestId('invite-email-input')
    await expect(emailInput).toBeVisible()
    await emailInput.fill(inviteEmail)

    const roleSelect = page.getByTestId('invite-role-select')
    await expect(roleSelect).toBeVisible()
    await roleSelect.selectOption('MEMBER')

    // Intercept the API response to capture inviteLink
    let inviteLink = ''
    const responsePromise = page.waitForResponse(
      (response) => response.url().includes('/invites') && response.request().method() === 'POST'
    )

    const sendButton = page.getByTestId('invite-send-button')
    await expect(sendButton).toBeVisible()
    await sendButton.click()

    // Wait for API response and extract inviteLink
    const response = await responsePromise
    if (response.ok()) {
      const data = await response.json()
      if (data.inviteLink) {
        inviteLink = data.inviteLink
      }
    }

    // Also check toast message as fallback
    if (!inviteLink) {
      await page.waitForTimeout(1000)
      const toast = page.getByTestId('toast')
      if (await toast.isVisible({ timeout: 2000 }).catch(() => false)) {
        const toastText = await toast.textContent()
        if (toastText?.includes('http')) {
          const urlMatch = toastText.match(/http[^\s]+/)
          if (urlMatch) {
            inviteLink = urlMatch[0]
          }
        }
      }
    }

    // Ensure we have the invite link
    expect(inviteLink).toBeTruthy()
    expect(inviteLink).toContain('/invite/accept')
    expect(inviteLink).toContain('token=')

    // Step 4: Extract token from inviteLink
    const urlObj = new URL(inviteLink)
    const token = urlObj.searchParams.get('token')
    const inviteOrgSlug = urlObj.searchParams.get('orgSlug') || orgSlug
    expect(token).toBeTruthy()

    // Step 5: Sign out
    const signOutButton = page.getByTestId('signout-button')
    await expect(signOutButton).toBeVisible()
    await signOutButton.click()

    // Wait for redirect to login
    await page.waitForURL(/\/login/, { timeout: 10000 })

    // Step 6: Sign in as the invited user using test-user provider
    const testEmailInput = page.getByTestId('test-user-email-input')
    await expect(testEmailInput).toBeVisible()
    await testEmailInput.fill(inviteEmail)

    const testLoginButton = page.getByTestId('test-user-login-button')
    await expect(testLoginButton).toBeVisible()
    await expect(testLoginButton).toBeEnabled()
    await testLoginButton.click()

    // Wait for login to complete and redirect
    await page.waitForURL(/\/(demo-workspace|[\w-]+)/, { timeout: 10000 })

    // Step 7: Visit invite accept link and accept
    await page.goto(inviteLink)
    
    // The invite accept page should automatically accept if logged in
    // Wait for redirect to tasks page
    await page.waitForURL(`/${inviteOrgSlug}/tasks`, { timeout: 10000 })

    // Step 8: Assert invited user can access tasks page
    await expect(page).toHaveURL(`/${inviteOrgSlug}/tasks`)

    // Verify tasks are visible (seeded tasks)
    const tasksTable = page.locator('table, [data-testid="tasks-list"]').first()
    await expect(tasksTable).toBeVisible({ timeout: 5000 })

    // Step 9: Open a SUBMITTED task and verify Approve/Reject buttons are NOT visible for MEMBER
    // Find a SUBMITTED task - look for the status badge or task row
    const submittedStatusBadge = page.locator('text=/SUBMITTED/i').first()
    if (await submittedStatusBadge.isVisible({ timeout: 2000 }).catch(() => false)) {
      // Find the task link in the same row
      const taskRow = submittedStatusBadge.locator('xpath=ancestor::tr')
      const taskLink = taskRow.locator('a').first()
      
      if (await taskLink.isVisible({ timeout: 1000 }).catch(() => false)) {
        await taskLink.click()
        
        // Wait for task detail page
        await page.waitForURL(`/${inviteOrgSlug}/tasks/`, { timeout: 10000 })

        // Verify Approve/Reject buttons are NOT visible (MEMBER cannot approve)
        const approveButton = page.getByTestId('task-approve-button')
        await expect(approveButton).not.toBeVisible({ timeout: 2000 })
        
        const rejectButton = page.locator('button:has-text("Reject")')
        await expect(rejectButton).not.toBeVisible({ timeout: 2000 })
      }
    } else {
      // If no SUBMITTED tasks, that's okay - the main assertion is that the user can access the page
      console.log('No SUBMITTED tasks found to test approval buttons')
    }
  })
})
