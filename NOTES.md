# Learning notes

## 1. Break it: borrow a 4th book
Borrow 3 books as a member, then click **Borrow** on a 4th.

- Status code from the server: ______
- Response body (Network tab → the `loans/` request → Response): ______
- Message shown in the UI: ______
- Is the message clear to a user? ______

## 2. Which tier talks to Supabase? ("member borrows a book")
- Network tab: which address did the browser send the borrow request to? (localhost:8000 or supabase.co?) ______
- Was there any request to `supabase.co` when I clicked Borrow? ______
- Supabase Table Editor → `loans`: did a new row appear? What is its `member_id`? ______
- So the chain is: Browser → ______ → ______

## 3. Logs: match Django terminal lines to my actions
| My action | Django terminal line |
|---|---|
| Opened the books list | ______ |
| Searched for a title | ______ |
| Clicked Borrow | ______ |
| Clicked Return | ______ |
| Borrowed a 4th book | ______ |

## 4. Predict, then check
"Member borrows a book" (under 3 loans, copies available).
- My prediction before clicking: ______
- Actual status code: ______
- Was I right? Why? ______
