# Actors and goals

Use cases for the lending system of the Komorebi Library. Both the library and the system are fictional; they exist so that you can try UC Lens.

Start with [UC-001](./library/summary/UC-001-read-a-book.md) for the overall flow.

## Scope

- `library`: Komorebi Library lending system

## Categories

Within the scope, each business area has its own directory. `lending` holds the use cases for lending and returns, and `reservation` holds the one for reservations.

## Use cases

| Actor | Goal | Level |
|---|---|---|
| Member | [Borrow a book and finish reading it](./library/summary/UC-001-read-a-book.md) | Summary |
| Member | [Borrow books](./library/lending/user-goal/UC-002-borrow-books.md) | User goal |
| Member | [Reserve a book](./library/reservation/user-goal/UC-003-reserve-a-book.md) | User goal |
| Librarian | [Take back books](./library/lending/user-goal/UC-004-take-back-books.md) | User goal |
| Member | [Identify the member](./library/subfunction/UC-005-identify-the-member.md) | Subfunction |
