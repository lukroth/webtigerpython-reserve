# from runner.runner import defaultrunner as _runner
import sqlite3
import pickle

# Error messages
errorNoDatabaseName = 'Please specify a name for your database'
errorColumnNameNotAString = 'Column name has to be a string'
errorWrongColumnNumber = 'Table has {zero} columns, but {one} value/s are provided. \
Please use tableInfo() to check the structure of your table. \
Use `None\' for empty fields and make sure you provide a value for each column.'
errorRemovingNonExistingPersistent = 'The entry {zero} you are trying to remove does not exist in table {one}.'
errorRemovingNonExistingNonPersistent = 'The entry {zero} you are trying to remove does not exist in this table.'
errorNotRepeatedAppendPersistent = 'The entry {zero} you are trying to append already exists in table {one}.'
errorNotRepeatedAppendNonPersistent = 'The entry {zero} you are trying to append already exists in this table.'
errorNotRepeatedColumn = 'The column {zero} you are trying to add already exists in table {one}.'
errorNotRepeatedColumnNonPersistent = 'The column {zero} you are trying to add already exists in this table.'
errorNotRepeatedTable = 'The table named {zero} already exists in database {one}. \
Please use getTables() command to get the list of all existing tables in your database.'
errorNotExistingColumnRemove = 'The column {zero} you are trying to remove does not exist in table {one}. \
Please use tableInfo() to check the structure of your table.'
errorNotExistingColumnRemoveNonPersistent = 'The column {zero} you are trying to remove does not exist in this table. \
Please use tableInfo() to check the structure of your table.'
errorNotExistingColumnRename = 'The column {zero} you are trying to rename does not exist in table {one}. \
Please use tableInfo() to check the structure of your table.'
errorNotExistingColumnNameNonPersistent = 'The column {zero} you are trying to rename does not exist in this table. \
Please use tableInfo() to check the structure of your table.'
errorNotExistingTable = "The table {zero} does not exist"
errorNotRemoveLastColumn = 'You cannot remove column {zero} since it is the only column in table {one}.'
errorNotRemoveLastColumnNonPersistent = 'You cannot remove column {zero} since it is the only column in this table.'
errorNoNewColumnName = 'Please specify a new column name to rename column {zero}.'
errorNoSuchElement = 'The table or variable {zero} does not exist in database {one}. \
Please use getTables() to get a list of all existing tables or use getVariables() \
to get a list of all existing variables in your database.'
errorNoColumnsNewTable = 'Please specify at least one column for your table.'

tableInfoColumnNo = '\nNumber of columns:'
tableInfoRecordNo = '\nCurrent number of records: '
tableInfoColumnList = '\nList of columns in order: '


def addSingleQuote(value):
    return f"'{value}'"

def addSingleQuoteToAllStringElements(value):
    result = []
    for elem in value:
        if type(elem) is str:
            result.append(addSingleQuote(elem))
        
        else:
            result.append(elem)

    return result

def checkIfRecordExistsInDatabase(cursor, tableName, record):
    cursor.execute(f"SELECT * FROM {tableName}")
    records = cursor.fetchall()
    recordsAsNonBlob = [convertRecordToNonBlob(list(record)) for record in records]
    for rec in recordsAsNonBlob:
        if record == rec:
            return True

    return False

def saveInDatabase(cursor, tableName, record):
    columnNames = getColumnNamesFromDatabase(cursor, tableName)
    if len(columnNames) != len(record):
        raise TypeError(errorWrongColumnNumber.format(zero=len(columnNames), one=len(record)))
    
    if checkIfRecordExistsInDatabase(cursor, tableName, record):
        raise TypeError(errorNotRepeatedAppendPersistent.format(zero=record, one=tableName))
    
    # Reserved keywords as column name need to be in double quotes
    for index, columnName in enumerate(columnNames):
        if columnName == 'Alter':
            columnNames[index] = '"Alter"'

    recordsWithBlob = convertRecordToBlob(record)

    columnNamesAsString = ', '.join(columnNames)
    questionMarks = ', '.join(['?' for _ in range(len(columnNames))])

    query = f"INSERT INTO {tableName} ({columnNamesAsString}) VALUES ({questionMarks})"

    cursor.execute(query, recordsWithBlob)

def getRecordsFromDatabase(cursor, tableName):
    query = f"SELECT * FROM {tableName}"
    cursor.execute(query)
    records = cursor.fetchall()

    return [convertRecordToNonBlob(list(record)) for record in records]

def getColumnNamesFromDatabase(cursor, tableName):
    query = f"PRAGMA table_info({tableName})"
    cursor.execute(query)
    result = cursor.fetchall()
    columnNames = [column[1] for column in result]

    return columnNames

def deleteRecordFromDatabase(cursor, tableName, record):
    columnNames = getColumnNamesFromDatabase(cursor, tableName)

    if not checkIfRecordExistsInDatabase(cursor, tableName, record):
        raise TypeError(errorRemovingNonExistingPersistent.format(zero=record, one=tableName))
    
    recordAsBlob = convertRecordToBlob(record)

    valuePlaceholder = " AND ".join([f"{columnName} = ?" for columnName in columnNames])
    query = f"DELETE FROM {tableName} WHERE {valuePlaceholder}"

    cursor.execute(query, recordAsBlob)

def checkIfColumnNameExists(cursor, tableName, columnName):
    columnNames = getColumnNamesFromDatabase(cursor, tableName)
    return columnName in columnNames

# FIXME: Not used
def convertRecordToDict(columnNames, record):
    dictRecord = {}
    for i in range(len(columnNames)):
        dictRecord[columnNames[i]] = record[i]
    
    return dictRecord

def convertRecordsToDict(columnNames, records):
    dictRecords = []
    for record in records:
        dictionnary = {}
        for i in range(len(columnNames)):
            dictionnary[columnNames[i]] = record[i]

        dictRecords.append(dictionnary)
    
    return dictRecords

def convertRecordToBlob(record):
        recordWithBlob = []
        for elem in record:
            if type(elem) is str or type(elem) is int or type(elem) is float:
                recordWithBlob.append(elem)
            else:
                recordWithBlob.append(pickle.dumps(elem))
        
        return recordWithBlob

def convertRecordToNonBlob(record):
    recordWithoutBlob = []
    for elem in record:
        if type(elem) is bytes:
            recordWithoutBlob.append(pickle.loads(elem))
        else:
            recordWithoutBlob.append(elem)
    
    return recordWithoutBlob

# My helper functions

def getAllTableNamesFromDatabase(cursor):
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
    tables = cursor.fetchall()
    tables = [table[0] for table in tables]
    return tables[1:]

# FIXME: Not used
def getColumnNames(cursor, tableName):
    cursor.execute(f"PRAGMA table_info({tableName})")
    columnNames = [column[1] for column in cursor.fetchall()]
    return columnNames

def convertRecordsToObj(records, columnNames):
    recordsAsObj = []
    for record in records:
        dictionnary = {}
        for i in range(len(columnNames)):
            dictionnary[columnNames[i]] = record[i]

        recordsAsObj.append(dictionnary)

    return recordsAsObj

def getAllRecordsFromTable(cursor, tableName):
    query = f"SELECT * FROM {tableName}"
    cursor.execute(query)
    records = cursor.fetchall()
    recodsAsNonBlob = [convertRecordToNonBlob(list(record)) for record in records]
    columnNames = getColumnNamesFromDatabase(cursor, tableName)
    recordsAsObj = convertRecordsToObj(recodsAsNonBlob, columnNames)

    return recordsAsObj

def getAllRecordsFromAllTables(cursor, databaseName):

    tableNames = getAllTableNamesFromDatabase(cursor)

    allTables = []

    for tableName in tableNames:
        tableObj = {
            'tableId': None,
            'name': tableName,
        }
        tableObj['columnNames'] = getColumnNamesFromDatabase(cursor, tableName)
        tableObj['content'] = getAllRecordsFromTable(cursor, tableName)
        tableObj['numberOfRows'] = len(tableObj['content'])
        tableObj['numberOfColumns'] = len(tableObj['columnNames'])
        allTables.append(tableObj)

    databaseObj = {
        'name': databaseName,
        'tables': allTables
    }

    return databaseObj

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



class Database:
    
    def __init__(self, databaseName):
        """
        When we create a database, we also create a table named variables_254380. This table is used to store variables,
        that are not tables. We choose this name because it is unlikely that the user will create a table with this name.
        """

        if type(databaseName) is not str:
            raise TypeError(errorNoDatabaseName)
        
        self.databaseName = databaseName

        connection = sqlite3.connect(databaseName)
        cursor = connection.cursor()
        cursor.execute("CREATE TABLE IF NOT EXISTS variables_254380(name, value BLOB)")
        connection.commit()

        # Send data to the UI
        updateDatabases(getAllRecordsFromAllTables(cursor, self.databaseName))

        connection.close()

    def __setattr__(self, key, value):
        # Internal variables
        if key in {'databaseName', 'connection', 'cursor'}:
            object.__setattr__(self, key, value)

        else:
            connection = sqlite3.connect(self.databaseName)
            cursor = connection.cursor()

            if type(value) is Table:

                # Check if the table with the name "key" already exists in the database
                cursor.execute(f"""SELECT name 
                FROM sqlite_master 
                WHERE type='table' 
                AND name='{key}';
                """)

                result = cursor.fetchone()

                if result:
                    popNonPersistentTable()
                    raise TypeError(errorNotRepeatedTable.format(zero=key, one=self.databaseName))
                
                # Delete the variable with the name "key" if it exists in variables_254380
                cursor.execute("DELETE FROM variables_254380 WHERE name = ?", (key,))

                # Create a new table
                if value.numberOfColumns < 1:
                    popNonPersistentTable()
                    raise TypeError(errorNoColumnsNewTable)
                
                query = "CREATE TABLE " + key + "("

                for i in range(value.numberOfColumns - 1):
                    if type(value.listOfColumnNames[i]) is str:
                        query += addSingleQuote(value.listOfColumnNames[i]) + ", "
                    
                    else:
                        query += value.listOfColumnNames[i] + ", "

                if type(value.listOfColumnNames[value.numberOfColumns - 1]) is str:
                    query = query + addSingleQuote(value.listOfColumnNames[value.numberOfColumns - 1]) + ")"
                
                else:
                    query = query + value.listOfColumnNames[value.numberOfColumns - 1] + ")"

                cursor.execute(query)

                # Send data to the UI
                updateDatabasesSetattrUI(getAllRecordsFromAllTables(cursor, self.databaseName))
            
            else:
                # Check if a table with the name "key" already exists. If it does, delete it
                cursor.execute(f"""SELECT name 
                FROM sqlite_master 
                WHERE type='table' 
                AND name='{key}';
                """)

                tableExists = cursor.fetchone()
                
                if tableExists:
                    cursor.execute(f"DROP TABLE {key}")

                if type(value) is list:
                    # Convert the list to our custom List
                    convertedToCustomList = List(value, self.databaseName, key)
                    serializedValue = pickle.dumps(convertedToCustomList)

                else:
                    serializedValue = pickle.dumps(value)

                # Add variable to variables_254380
                cursor.execute(f"UPDATE variables_254380 SET value = ? WHERE name = ?", (serializedValue, key))

                if cursor.rowcount == 0:
                    cursor.execute("INSERT INTO variables_254380 VALUES (?, ?)", (key, serializedValue))

                # Send data to the UI
                updateDatabasesSetattrUI(getAllRecordsFromAllTables(cursor, self.databaseName))

            connection.commit()
            connection.close()

    def __getattr__(self, key):
        connection = sqlite3.connect(self.databaseName)
        cursor = connection.cursor()

        # First we check if the key exists as a variable
        cursor.execute("SELECT value FROM variables_254380 WHERE name = ?", (key,))
        variable = cursor.fetchone()

        if variable is not None:
            return pickle.loads(variable[0])

        # Then we check if the key exists as a table
        cursor.execute(f"SELECT name FROM sqlite_master WHERE type='table' AND name='{key}'")
        tableExists = cursor.fetchone()

        if tableExists is None:
            raise TypeError(errorNoSuchElement.format(zero=key, one=self.databaseName))
        
        # Get column names
        cursor.execute(f"PRAGMA table_info({key})")
        columnNames = [column[1] for column in cursor.fetchall()]

        # Get all records
        cursor.execute(f"SELECT * FROM {key}")
        records = [list(record) for record in cursor.fetchall()]
        records = convertRecordToNonBlob(records)

        # We create a new table object
        table = Table(*columnNames)
        table.tableName = key
        table.database = self

        table.listOfRecords = records
        table.savedInDatabase = True

        connection.close()

        return table

    def execute(self, query):
        connection = sqlite3.connect(self.databaseName)
        cursor = connection.cursor()

        result = cursor.execute(query).fetchall()

        connection.commit()
        connection.close()
        
        return result

    def getTables(self):
        connection = sqlite3.connect(self.databaseName)
        cursor = connection.cursor()

        result = cursor.execute("SELECT name FROM sqlite_master").fetchall()
        connection.close()

        tables = [tableName[0] for tableName in result]
        return tables[1:]

    def getVariables(self):
        connection = sqlite3.connect(self.databaseName)
        cursor = connection.cursor()

        result = cursor.execute("SELECT name FROM variables_254380").fetchall()
        connection.close()

        return [variableName[0] for variableName in result]

    def removeTable(self, tableName):
        connection = sqlite3.connect(self.databaseName)
        cursor = connection.cursor()

        cursor.execute(f"""SELECT name 
            FROM sqlite_master 
            WHERE type='table' 
            AND name='{tableName}';
            """)

        tableExists = cursor.fetchone()
        
        if tableExists:
            cursor.execute(f"DROP TABLE {tableName}")
            connection.commit()
            connection.close()
            return
        
        connection.close()
        TypeError(errorNotExistingTable.format(zero=tableName))

class List(list):
    
    def __init__(self, listContent, databaseName, listName):
        super().__init__(listContent)
        self.databaseName = databaseName
        self.listName = listName

    def __setitem__(self, index, value):
        super().__setitem__(index, value)
        connection = sqlite3.connect(self.databaseName)
        cursor = connection.cursor()
        cursor.execute(f"UPDATE variables_254380 SET value = ? WHERE name = ?", (pickle.dumps(self), self.listName))
        connection.commit()
        connection.close()

    def insert(self, index, value):
        super().insert(index, value)
        connection = sqlite3.connect(self.databaseName)
        cursor = connection.cursor()
        cursor.execute(f"UPDATE variables_254380 SET value = ? WHERE name = ?", (pickle.dumps(self), self.listName))
        connection.commit()
        connection.close()

    def append(self, value):
        super().append(value)
        connection = sqlite3.connect(self.databaseName)
        cursor = connection.cursor()
        cursor.execute(f"UPDATE variables_254380 SET value = ? WHERE name = ?", (pickle.dumps(self), self.listName))
        connection.commit()
        connection.close()

    def remove(self, value):
        super().remove(value)
        connection = sqlite3.connect(self.databaseName)
        cursor = connection.cursor()
        cursor.execute(f"UPDATE variables_254380 SET value = ? WHERE name = ?", (pickle.dumps(self), self.listName))
        connection.commit()
        connection.close()

    def pop(self):
        super().pop()
        connection = sqlite3.connect(self.databaseName)
        cursor = connection.cursor()
        cursor.execute(f"UPDATE variables_254380 SET value = ? WHERE name = ?", (pickle.dumps(self), self.listName))
        connection.commit()
        connection.close()

    def clear(self):
        super().clear()
        connection = sqlite3.connect(self.databaseName)
        cursor = connection.cursor()
        cursor.execute(f"UPDATE variables_254380 SET value = ? WHERE name = ?", (pickle.dumps(self), self.listName))
        connection.commit()
        connection.close()



class Dictionary(dict):
    
    def __init__(self, dictContent, unprocessedRow, databaseName, table, savedInDatabase):
        super().__init__(dictContent)
        self.dictContent = dictContent
        self.unprocessedRow = unprocessedRow
        self.databaseName = databaseName
        self.table = table
        self.savedInDatabase = savedInDatabase

    def __setitem__(self, key, value):
        super().__setitem__(key, value)
        if self.savedInDatabase:
            connection = sqlite3.connect(self.databaseName)
            cursor = connection.cursor()
            cursor.execute(f"UPDATE {self.table.tableName} SET {key} = ? WHERE ", (value,))
            connection.commit()
            connection.close()
        else:
            index = self.table.listOfColumnNames.index(key)
            for idx, record in enumerate(self.table.listOfRecords):
                if self.unprocessedRow == record:
                    self.table.listOfRecords[idx][index] = value
                    break

    def __getitem__(self, key):
        return super().__getitem__(key)


class Table:

    def checkIfRowAlreadyExistsNonPersistent(self, record):
        if self.numberOfColumns != len(record):
            return False

        for rec in self.listOfRecords:
            if rec == record:
                return True
        
        return False
    
    def convertElementsToString(self, value):
        return list(map(str, value))
    
    def createDictFromTable(self):
        dictRecords = []

        if self.savedInDatabase:
            connection = sqlite3.connect(self.database.databaseName)
            cursor = connection.cursor()
            columnNames = getColumnNamesFromDatabase(cursor, self.tableName)
            records = getRecordsFromDatabase(cursor, self.tableName)
            connection.close()

            for record in records:
                dictionnary = {}
                for i in range(len(columnNames)):
                    dictionnary[columnNames[i]] = record[i]

                dictRecords.append(dictionnary)

        else:
            for record in self.listOfRecords:
                dictionnary = {}
                for i in range(len(self.listOfColumnNames)):
                    dictionnary[self.listOfColumnNames[i]] = record[i]

                dictRecords.append(dictionnary)
        
        return dictRecords
    
    # Tables that are not bound to a database don't have a name which means
    # we cannot access them. Each table has a unique id which is used to access.
    tableId = 0

    def __init__(self, *columnNames):
        self.listOfRecords = []
        self.savedInDatabase = False
        self.database = None
        self.tableName = None
        self.tableId = Table.tableId
        Table.tableId += 1
        
        if len(columnNames) < 1:
            raise TypeError(errorNoColumnsNewTable)
        
        for name in columnNames:
            if type(name) is not str:
                raise TypeError(errorColumnNameNotAString)
        
        self.listOfColumnNames = list(columnNames)
        self.numberOfColumns = len(self.listOfColumnNames)
        
        # Update the UI
        tableObj = {
            'tableId' : self.tableId,
            'name' : self.tableName,
            'content' : self.createDictFromTable(),
            'numberOfColumns' : self.numberOfColumns,
            'numberOfRows' : len(self.listOfRecords),
            'columnNames' : self.listOfColumnNames
        }

        updateNonPersistentTablesUI(tableObj)

    def __len__(self):
        return len(self.listOfRecords)

    def __iter__(self):
        if self.savedInDatabase:
            connection = sqlite3.connect(self.database.databaseName)
            cursor = connection.cursor()
            columnNames = getColumnNamesFromDatabase(cursor, self.tableName)
            records = getRecordsFromDatabase(cursor, self.tableName)
            connection.close()

            recordsAsDict = convertRecordsToDict(columnNames, records)
            customDicts = []
            for i in range(len(recordsAsDict)):
                customDicts.append(Dictionary(recordsAsDict[i], records[i], self.database.databaseName, self, True))

            return iter(customDicts)
        else:
            recordsAsDict = convertRecordsToDict(self.listOfColumnNames, self.listOfRecords)
            customDicts = []
            for i in range(len(recordsAsDict)):
                customDicts.append(Dictionary(recordsAsDict[i], self.listOfRecords[i], None, self, False))

            return iter(customDicts)

    def __str__(self):
        return str(self.createDictFromTable())

    def append(self, *record):
        record = list(record)

        if len(record) != 0 and type(record[0]) is Dictionary:
            record = list(record[0].values())

        if self.savedInDatabase:
            connection = sqlite3.connect(self.database.databaseName)
            cursor = connection.cursor()
            saveInDatabase(cursor, self.tableName, record)
            connection.commit()

            # Send data to the UI
            updateDatabasesSetattrUI(getAllRecordsFromAllTables(cursor, self.database.databaseName))
            
            connection.close()
        
        else:
            if self.numberOfColumns != len(record):
                raise TypeError(errorWrongColumnNumber.format(zero=self.numberOfColumns, one=len(record)))
            
            if self.checkIfRowAlreadyExistsNonPersistent(record):
                raise TypeError(errorNotRepeatedAppendNonPersistent.format(zero=record))
            
            self.listOfRecords.append(record)


            # Update the UI
            tableObj = {
                'tableId' : self.tableId,
                'name' : self.tableName,
                'content' : self.createDictFromTable(),
                'numberOfColumns' : self.numberOfColumns,
                'numberOfRows' : len(self.listOfRecords),
                'columnNames' : self.listOfColumnNames
            }

            updateNonPersistentTablesUI(tableObj)


    def remove(self, *record):
        record = list(record)
        
        if self.savedInDatabase:
            connection = sqlite3.connect(self.database.databaseName)
            cursor = connection.cursor()
            deleteRecordFromDatabase(cursor, self.tableName, record)
            connection.commit()

            # Send data to the UI
            updateDatabasesSetattrUI(getAllRecordsFromAllTables(cursor, self.database.databaseName))
            
            connection.close()

        else:
            if self.numberOfColumns != len(record):
                raise TypeError(errorWrongColumnNumber.format(zero=self.numberOfColumns, one=len(record)))
            
            # recordAsString = addSingleQuoteToAllStringElements(record)

            if not self.checkIfRowAlreadyExistsNonPersistent(record):
                raise TypeError(errorRemovingNonExistingNonPersistent.format(zero=record))
            
            self.listOfRecords.remove(record)

            # Update the UI
            tableObj = {
                'tableId' : self.tableId,
                'name' : self.tableName,
                'content' : self.createDictFromTable(),
                'numberOfColumns' : self.numberOfColumns,
                'numberOfRows' : len(self.listOfRecords),
                'columnNames' : self.listOfColumnNames
            }

            updateNonPersistentTablesUI(tableObj)


    def addColumn(self, columnName):
        if self.savedInDatabase:
            connection = sqlite3.connect(self.database.databaseName)
            cursor = connection.cursor()
            if checkIfColumnNameExists(cursor, self.tableName, columnName):
                raise TypeError(errorNotRepeatedColumn.format(zero=columnName, one=self.tableName))
            
            query= f"ALTER TABLE {self.tableName} ADD COLUMN {columnName}"

            # Execute SQL command
            cursor.execute(query)
            connection.commit()

            # Send data to the UI
            updateDatabasesSetattrUI(getAllRecordsFromAllTables(cursor, self.database.databaseName))
            
            connection.close()
        
        else:
            if type(columnName) is not str:
                raise TypeError(errorColumnNameNotAString)
            
            if columnName in self.listOfColumnNames:
                raise TypeError(errorNotRepeatedColumnNonPersistent.format(zero=columnName))
            
            self.listOfColumnNames.append(columnName)

            for record in self.listOfRecords:
                record.append(None)

            self.numberOfColumns += 1

            # Update the UI
            tableObj = {
                'tableId' : self.tableId,
                'name' : self.tableName,
                'content' : self.createDictFromTable(),
                'numberOfColumns' : self.numberOfColumns,
                'numberOfRows' : len(self.listOfRecords),
                'columnNames' : self.listOfColumnNames
            }

            updateNonPersistentTablesUI(tableObj)


    def removeColumn(self, columnName):
        if self.savedInDatabase:
            connection = sqlite3.connect(self.database.databaseName)
            cursor = connection.cursor()
            if not checkIfColumnNameExists(cursor, self.tableName, columnName):
                raise TypeError(errorNotExistingColumnRemove.format(zero=columnName, one=self.tableName))
            
            columnNames = getColumnNamesFromDatabase(cursor, self.tableName)
            if len(columnNames) == 1:
                raise TypeError(errorNotRemoveLastColumn.format(zero=columnName, one=self.tableName))

            cursor.execute(f"ALTER TABLE {self.tableName} DROP COLUMN {columnName}")
            connection.commit()

            # Send data to the UI
            updateDatabasesSetattrUI(getAllRecordsFromAllTables(cursor, self.database.databaseName))
            
            connection.close()
        
        else:
            if type(columnName) is not str:
                raise TypeError(errorColumnNameNotAString)
            
            if columnName not in self.listOfColumnNames:
                raise TypeError(errorNotExistingColumnRemoveNonPersistent.format(zero=columnName))
            
            if self.numberOfColumns == 1:
                raise TypeError(errorNotRemoveLastColumnNonPersistent.format(zero=columnName))

            indexOfColumnName = self.listOfColumnNames.index(columnName)
            self.listOfColumnNames.remove(columnName)

            for record in self.listOfRecords:
                del record[indexOfColumnName]
            self.numberOfColumns -= 1

            # Update the UI
            tableObj = {
                'tableId' : self.tableId,
                'name' : self.tableName,
                'content' : self.createDictFromTable(),
                'numberOfColumns' : self.numberOfColumns,
                'numberOfRows' : len(self.listOfRecords),
                'columnNames' : self.listOfColumnNames
            }

            updateNonPersistentTablesUI(tableObj)

    def renameColumn(self, oldName, newName):
        if self.savedInDatabase:
            connection = sqlite3.connect(self.database.databaseName)
            cursor = connection.cursor()
            if not checkIfColumnNameExists(cursor, self.tableName, oldName):
                raise TypeError(errorNotExistingColumnRename.format(zero=oldName, one=self.tableName))
            
            if oldName == newName:
                raise TypeError(errorNoNewColumnName.format(zero=oldName))
            
            if checkIfColumnNameExists(cursor, self.tableName, newName):
                raise TypeError(errorNotRepeatedColumn.format(zero=newName, one=self.tableName))

            query = f'ALTER TABLE {self.tableName} RENAME COLUMN "{oldName}" TO "{newName}"'

            cursor.execute(query)
            connection.commit()

            # Send data to the UI
            updateDatabasesSetattrUI(getAllRecordsFromAllTables(cursor, self.database.databaseName))

            connection.close()
        
        else:
            if type(oldName) is not str or type(newName) is not str:
                raise TypeError(errorColumnNameNotAString)
            
            if oldName not in self.listOfColumnNames:
                raise TypeError(errorNotExistingColumnRename.format(zero=oldName, one=self.tableName))

            if newName in self.listOfColumnNames:
                raise TypeError(errorNotRepeatedColumnNonPersistent.format(zero=newName))
            
            indexOfOldColumnName = self.listOfColumnNames.index(oldName)
            self.listOfColumnNames[indexOfOldColumnName] = newName

            # Update the UI
            tableObj = {
                'tableId' : self.tableId,
                'name' : self.tableName,
                'content' : self.createDictFromTable(),
                'numberOfColumns' : self.numberOfColumns,
                'numberOfRows' : len(self.listOfRecords),
                'columnNames' : self.listOfColumnNames
            }

            updateNonPersistentTablesUI(tableObj)

    def tableInfo(self):
        if self.savedInDatabase:
            connection = sqlite3.connect(self.database.databaseName)
            cursor = connection.cursor()
            columnNames = getColumnNamesFromDatabase(cursor, self.tableName)
            records = getRecordsFromDatabase(cursor, self.tableName)
            connection.close()
        else:
            columnNames = self.listOfColumnNames
            records = self.listOfRecords

        return tableInfoColumnNo + str(self.numberOfColumns) + tableInfoRecordNo + str(len(records)) + tableInfoColumnList + str(columnNames)


########################################
# Internal Use Variables and Functions #
########################################

_database1_made = False
_database1Buffer = []
_bufferSize = 1

def _dispatchBuffer():
    if (len(_database1Buffer) > 0):
        database1BufferTmp = _database1Buffer.copy()
        _database1Buffer.clear()
        return _runner.callback('database1', data=database1BufferTmp)

def _addAction(command, args=None):
    _database1Buffer.append([command, args])
    if (_bufferSize > 0 and len(_database1Buffer) >= _bufferSize):
        return _dispatchBuffer()