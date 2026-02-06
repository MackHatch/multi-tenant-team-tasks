import { test, expect } from '@playwright/test'

test.describe('Task Approval Workflow', () => {
  test('should complete full task approval workflow', async ({ page }) => {
    // Step 1: Go to login page
    await page.goto('/login')
    await expect(page).toHaveURL(/\/login/)

    // Step 2: Click "Continue as Demo User" button
    const demoButton = page.getByTestId('login-demo-button')
    await expect(demoButton).toBeVisible()
    await demoButton.click()

    // Step 3: Wait for redirect to dashboard or tasks page
    // The demo user should land on the dashboard or tasks page
    await page.waitForURL(/\/(demo-workspace|[\w-]+)(\/tasks)?/, { timeout: 10000 })
    
    // Extract org slug from URL
    const url = page.url()
    const orgSlugMatch = url.match(/\/([\w-]+)/)
    const orgSlug = orgSlugMatch ? orgSlugMatch[1] : 'demo-workspace'

    // Step 4: Navigate to New Task page and create a task
    // First, go to tasks page if not already there
    if (!url.includes('/tasks')) {
      const tasksLink = page.getByTestId('nav-tasks-link')
      await tasksLink.click()
      await page.waitForURL(`/${orgSlug}/tasks`)
    }

    // Click "New Task" button
    const newTaskButton = page.getByTestId('new-task-button')
    await expect(newTaskButton).toBeVisible()
    await newTaskButton.click()

    // Wait for new task page
    await page.waitForURL(`/${orgSlug}/tasks/new`)

    // Fill in task form
    const taskTitle = `E2E Test Task ${Date.now()}`
    const titleInput = page.getByTestId('task-title-input')
    await expect(titleInput).toBeVisible()
    await titleInput.fill(taskTitle)

    const descriptionInput = page.getByTestId('task-description-input')
    await descriptionInput.fill('This is a test task created by E2E tests')

    // Submit the form
    const saveButton = page.getByTestId('task-save-button')
    await expect(saveButton).toBeVisible()
    await saveButton.click()

    // Wait for redirect to task detail page
    await page.waitForURL(`/${orgSlug}/tasks/`, { timeout: 10000 })

    // Step 5: Submit the task for approval
    const submitButton = page.getByTestId('task-submit-button')
    await expect(submitButton).toBeVisible()
    await expect(submitButton).toBeEnabled()
    await submitButton.click()

    // Wait for status to change to SUBMITTED
    const statusBadge = page.getByTestId('status-badge')
    await expect(statusBadge).toContainText('SUBMITTED', { timeout: 10000 })

    // Step 6: Approve the task
    // Note: Demo user is ADMIN, so they can approve their own tasks
    const approveButton = page.getByTestId('task-approve-button')
    await expect(approveButton).toBeVisible()
    await expect(approveButton).toBeEnabled()
    await approveButton.click()

    // Step 7: Assert status badge shows APPROVED
    await expect(statusBadge).toContainText('APPROVED', { timeout: 10000 })

    // Assert history timeline contains approve event
    const historyTimeline = page.getByTestId('history-timeline')
    await expect(historyTimeline).toBeVisible()
    
    // Check for approve event in history
    const approveEvent = historyTimeline.locator('text=/approved/i')
    await expect(approveEvent).toBeVisible()
  })
})
