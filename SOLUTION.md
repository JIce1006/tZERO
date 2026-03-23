
# Justice Andersen — Fintech Marketplace Solution

**Marketplace:**
- Filter assets by category (e.g., security type)
- Search by company name or trading symbol
- Sort by name, price, or performance
- Pagination and adjustable results per page

**Asset Page:**
- Real-time order book (buy/sell orders)
- API endpoint to place buy or sell orders directly
- Track your position and open/cancelled orders for each asset
- Interactive price chart based on data from daily price history
- Displays details about the asset, company
- Visual indicators for perfomance from charting (using recharts)
- Change view over time for the asset and pricing at any point in that period

**Portfolio Page:**
- Track total portfolio value (cash + holdings)
- View all current positions
- Monitor open/pending orders
- api endpoint to transfer from banking balance to trading balance (in portfolio) and to fetch the balance
- api endpoint to fetch user's trading holdings / positions to display them on the portfolio
- api endpoint to fetch user's trading history and open orders and display them, as well as cancel orders
- also added UI features to reflect the user's ability to display orders/transactions, cancel them, show total portfolio value, transfer cash etc.


## Improvements to be made

- **Implement Order Book Updating** The order book template is what is currently displayed rather than a live updating version, I did not have enough time to edit it
- **Implement Cash History** Add cash over time tracker to the portfolio as opposed to just having the implication from trades and current balance
- **Add Automated Tests:** More time would allow for robust unit/integration tests, especially for the matching engine and API routes
- **Analytics:** Expand portfolio analytics, add performance charts to the portfolio, and implement more options for filtering/sorting
- **UI Polish:** Refine the look and color palate, make the portfolio more visually interesting, add more instruction.

Video:
https://youtu.be/XuBh9Eu2KCc