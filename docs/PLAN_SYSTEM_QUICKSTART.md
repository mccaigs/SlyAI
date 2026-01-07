# Quick Start Guide: Testing the Plan Configuration System

## 🚀 5-Minute Test

### Step 1: Navigate to Plans Admin
```
URL: http://localhost:3000/admin/plans
```

1. Click on any existing plan (or create a new one)
2. You should see the new **two-column layout**

### Step 2: Test Feature Toggles

**Location:** "Included Features & Tools" section

1. Click on any feature card (e.g., "DeepSearch")
2. Verify:
   - ✅ Card highlights in blue when enabled
   - ✅ Checkmark appears
   - ✅ Success message shows at top
   - ✅ No page reload (instant update)

3. Click again to disable
4. Verify disabled state (gray card, no checkmark)

### Step 3: Test Token Allocation

**Location:** "Token Allocation" section

1. Select "Total Monthly Token Pool" mode
2. Enter values:
   - Total Monthly Tokens: `1000000`
   - Daily Token Cap: `50000`
   - Refill Day: `1`
3. Click "Save Token Allocation"
4. Verify success message

5. Switch to "Per-Model Token Caps" mode
6. Verify the info message appears
7. Switch back to Total Pool

### Step 4: Test Model Management

**Location:** "AI Models Available on This Plan" section

1. Click "Add Model"
2. Select a model from dropdown
3. Fill in:
   - Max Tokens: `4096`
   - Monthly Cap USD: `10`
   - Monthly Token Limit: `100000`
   - Daily Token Limit: `5000`
4. Click "Add Model"
5. Verify model appears in table

6. Try to remove the model (trash icon)
7. Confirm removal
8. Verify it's gone

### Step 5: Verify Cost Summary

**Location:** Right sidebar (desktop) or bottom (mobile)

1. Observe the cost summary card
2. Verify it shows:
   - ✅ Estimated monthly cost (e.g., "$6.42")
   - ✅ Plan prices in different currencies
   - ✅ Margin percentages
   - ✅ Green/yellow/red health indicators

3. Change token limits in "Token Allocation"
4. Wait 5 seconds
5. Verify cost summary auto-refreshes

6. Add a new expensive model
7. Verify cost increases in summary

---

## 🧪 Detailed Testing Scenarios

### Scenario A: Create a "Basic" Plan from Scratch

1. Go to `/admin/plans`
2. Click "Create New Plan"
3. Fill in:
   - **Slug**: `basic`
   - **Name**: `Basic Plan`
   - **Description**: `Essential tools for students`
   - **Display Order**: `1`
4. Add pricing:
   - GBP: `990` (£9.90)
   - USD: `1200` ($12.00)
5. Save

6. Enable features:
   - ✅ Chat
   - ✅ Notes
   - ✅ Files
   - ✅ Study Mode

7. Configure token allocation:
   - Mode: Total Pool
   - Monthly: `500000`
   - Daily: `20000`

8. Add model:
   - Model: GPT-4o-mini
   - Priority: 1
   - Max Tokens: 4096

9. Check cost summary:
   - Should show low cost
   - High margin (>70%)

### Scenario B: Upgrade "Pro" Plan

1. Navigate to existing "Pro" plan
2. Enable premium features:
   - ✅ DeepSearch
   - ✅ Think
   - ✅ Agents
   - ✅ Create Images

3. Add more models:
   - Claude 3.5 Haiku (priority 2)
   - Gemini 1.5 Flash (priority 3)

4. Increase token allocation:
   - Change from `1000000` to `2000000`

5. Observe cost summary:
   - Cost increases
   - Margin may drop (watch for warnings)

6. Adjust pricing if needed:
   - Increase GBP price to restore margin

### Scenario C: Switch Allocation Modes

1. Start with Total Pool mode
   - Monthly: `1000000`

2. Switch to Per-Model mode

3. Go to "AI Models Available"

4. For each model, set individual limits:
   - GPT-4o-mini: `500000` monthly
   - Claude Haiku: `300000` monthly
   - Gemini Flash: `200000` monthly

5. Observe cost summary updates

6. Switch back to Total Pool

7. Verify settings are preserved

---

## 🐛 Common Issues & Fixes

### Issue 1: "Cost summary shows $0.00"
**Cause:** No token limits or models configured

**Fix:**
1. Add at least one model
2. Set token allocation (either mode)
3. Wait 5 seconds for auto-refresh

### Issue 2: "Feature toggle doesn't save"
**Cause:** API error or auth issue

**Fix:**
1. Open browser console (F12)
2. Look for red errors
3. Check Network tab for failed requests
4. Verify you're logged in as admin

### Issue 3: "Models API returns empty"
**Cause:** No models are enabled globally

**Fix:**
1. Go to `/admin/models`
2. Sync models from OpenRouter
3. Enable at least one model
4. Return to plan editor

### Issue 4: "Margin showing negative"
**Cause:** Token limits are too high for the price

**Fix:**
1. Reduce token limits, OR
2. Increase plan price, OR
3. Remove expensive models

### Issue 5: "Can't add model (already assigned)"
**Cause:** Model is already in the plan

**Fix:**
1. Check the models table
2. If duplicate, remove one first
3. Then re-add with correct settings

---

## ✅ Success Indicators

You know the system is working when:

- ✅ Feature toggles respond instantly (no page reload)
- ✅ Cost summary auto-updates every 5 seconds
- ✅ Adding models immediately appears in table
- ✅ Token allocation saves without errors
- ✅ Margin warnings appear when <60%
- ✅ Mobile view stacks correctly
- ✅ All API calls return 200 OK

---

## 📊 Visual Test Matrix

| Component | Action | Expected Result |
|-----------|--------|-----------------|
| **Features** | Toggle on | Blue card, checkmark, success message |
| **Features** | Toggle off | Gray card, no checkmark |
| **Token Alloc** | Switch mode | UI updates, info text changes |
| **Token Alloc** | Save | Success message, no errors |
| **Models** | Add | Appears in table, cost updates |
| **Models** | Remove | Disappears from table, cost updates |
| **Models** | Change priority | Reorders in table |
| **Cost Summary** | Wait 5s | Auto-refreshes |
| **Cost Summary** | Change limits | Margin recalculates |
| **Cost Summary** | Low margin | Red warning appears |
| **Mobile** | Resize to 375px | Sidebar moves to bottom |
| **Admin Auth** | Logout | 401 on API calls |

---

## 🎯 Key Metrics to Verify

After testing, check:

1. **Database state** (via Prisma Studio):
   ```bash
   npx prisma studio
   ```
   - PlanFeature records created
   - PlanLimits updated
   - PlanModel records created

2. **Audit logs**:
   - Go to `/admin/audit-log`
   - Verify actions logged:
     - `ENABLE_PLAN_FEATURE`
     - `UPDATE_PLAN_TOKEN_ALLOCATION`
     - `planModel.create`

3. **Network requests** (Browser DevTools):
   - All API calls return 200
   - No unnecessary re-fetches
   - Cost summary polls every 5s

---

## 🔧 Next Steps After Testing

Once the UI works:

1. **Integrate enforcement**:
   - Add feature checks to AI routes
   - Add model access checks
   - Add token limit checks

2. **Seed demo plans**:
   - Basic, Pro, Elite, Ultimate
   - Different token allocations
   - Different feature sets

3. **Monitor margins**:
   - Set up alerts for low margins
   - Track actual vs estimated costs

4. **User-facing changes**:
   - Update pricing page to show features
   - Add "Upgrade" prompts when limits hit
   - Show remaining tokens to users

---

**Ready to test?** Start at `/admin/plans` and follow Step 1 above! 🚀
