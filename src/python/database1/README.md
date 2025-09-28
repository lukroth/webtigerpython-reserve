# database1 Python Package

This package contains the structure and commands related to database1.

## database1 Functions

### Functions related to the Database class

| Method       | Used in 'Einfach Informatik: Programmieren 7-9' textbook? | Description                                                                           |
| ------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| execute      | No                                                        | It takes a SQL query as a string and executes it on a database object.                |
| getTables    | No                                                        | Returns all the table names as a list that are stored in the database.                |
| getVariables | No                                                        | Returns all the variable names as a list that are stored in the database.             |
| removeTable  | No                                                        | It takes a table name as a string and removes the associated table from the database. |

### Function related to the Table class

| Method       | Used in 'Einfach Informatik: Programmieren 7-9' textbook? | Description                                                                                     |
| ------------ | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| append       | Yes                                                       | It takes a record as non-keyword arguments and stores it in the table                           |
| len          | Yes                                                       | Returns the number of records in the table.                                                     |
| remove       | Yes                                                       | It takes a record as a non-keyword argument and removes it in the table.                        |
| tableInfo()  | No                                                        | It returns the table’s name, number of columns, names of the columns, and the number of records |
| addColumn    | No                                                        | It adds a new column in the table.                                                              |
| removeColumn | No                                                        | It removes a column in the table.                                                               |
| renameColumn | No                                                        | It renames an exsiting column.                                                                  |

## Test

The folder '/test' contains two files: database1T.py and test_database1T.py. database1T.py contains the exact same code as database1.py but we have commented out code piece of code that is responsible for the updates of tables in the UI. These are the following modification we did in database1T.py:

1. ```python
    # from runner.runner import defaultrunner as _runner
   ```

2. ```python
    def updateDatabases(databaseObj):
        pass
        # _addAction('updateDatabasesUI', [databaseObj])

    def updateDatabasesSetattrUI(databaseObj):
        pass
        # _addAction('updateDatabasesSetattrUI', [databaseObj])

    def updateNonPersistentTablesUI(tableObj):
        pass
        # _addAction('updateNonPersistentTablesUI', [tableObj])

    def popNonPersistentTable():
        pass
        # _addAction('popNonPersistentTable', [])
   ```

The reason is that we want to unit test only the functionality of database1 and not the UI. test_database1T.py contains all the tests. If you make a change to database1.py, you should also make the same change in the database1T.py.

For unit testing we are using the pytest framework. Install pytest with `pip install pytest`
(see https://docs.pytest.org/en/8.2.x/ for more information)

To run all the test from test_database1.py:

1. Open the terminal and go to the folder xlogoonline/src/app/python/database1/tests
2. Run the the command `pytest` (for more information on the test run `pytest -v` instead)
