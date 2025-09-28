import pytest
import os
import sqlite3
from database1T import *

@pytest.fixture()
def create_empty_database():
    db_name = "meine_datenbank"
    connection = sqlite3.connect(db_name)
    yield connection
    connection.close()
    os.remove(db_name)

# Setting int float, strings and boolean in Database and checking if it is set correctly

@pytest.mark.parametrize("number", [0, -100, -22, 15, 10007])
def test_set_int_in_database(create_empty_database, number):
    DB = Database("meine_datenbank")
    DB.x = number
    assert DB.x == number

@pytest.mark.parametrize("number", [1.2,21 -109.58974, -29.232, 18.88, 10007.0])
def test_set_float_in_database(create_empty_database, number):
    DB = Database("meine_datenbank")
    DB.x = number
    assert DB.x == number

@pytest.mark.parametrize("string", ["Apple", "Usain Bolt", "", "CAPITAL", "small"])
def test_set_string_in_database(create_empty_database, string):
    DB = Database("meine_datenbank")
    DB.x = string
    assert DB.x == string

@pytest.mark.parametrize("boolean", [True, False])
def test_set_boolean_in_database(create_empty_database, boolean):
    DB = Database("meine_datenbank")
    DB.x = boolean
    assert DB.x == boolean

# Changing number (int or float) in Database and checking if it is modified correctly

@pytest.mark.parametrize("initial_value, number", [(0, 10.1), (-100, -21.4) , (-22, 116), (15.21, -4324.99), (10007.9, 17.123)])
def test_add_in_database(create_empty_database, initial_value, number):
    DB = Database("meine_datenbank")
    DB.x = initial_value
    DB.x += number
    assert DB.x == initial_value + number

@pytest.mark.parametrize("initial_value, number", [(0, 10.1), (-100, -21.4) , (-22, 116), (15.21, -4324.99), (10007.9, 17.123)])
def test_multiply_in_database(create_empty_database, initial_value, number):
    DB = Database("meine_datenbank")
    DB.x = initial_value
    DB.x *= number
    assert DB.x == initial_value * number

@pytest.mark.parametrize("initial_list", [[], [0], [1, 8.45, 22], [True, False], [10007.9, 17, "Hans Schmidt", True]])
def test_set_list_in_database(create_empty_database, initial_list):
    DB = Database("meine_datenbank")
    DB.x = initial_list
    assert DB.x == initial_list

@pytest.mark.parametrize("initial_list, value", [([], 2), ([0], "Apple"), ([1, 8.45, 22], True), ([True, False], 22.78), ([10007.9, 17, "Hans Schmidt", True], 88)])
def test_append_list_in_database(create_empty_database, initial_list, value):
    DB = Database("meine_datenbank")
    DB.x = initial_list
    DB.x.append(value)
    copy_initial_list = initial_list.copy()
    copy_initial_list.append(value)
    assert DB.x == copy_initial_list

# Testting non-persistent tables

def test_no_args_non_persistent_table():
    with pytest.raises(TypeError) as exac_info:
        Table()

    assert str(exac_info.value) == "Please specify at least one column for your table."


def test_set_non_persistent_tables():
    teilnehmer = Table("Vorname", "Nachname")
    assert str(teilnehmer) == "[]"

# append
def test_different_args_append_non_persistent_tables():
    teilnehmer = Table("Vorname", "Nachname")
    teilnehmer.append("Hans", "Schmidt")
    with pytest.raises(TypeError) as exac_info:
        teilnehmer.append("Peter", "Müller", 23)
    
    assert str(exac_info.value) == "Table has 2 columns, but 3 value/s are provided. \
Please use tableInfo() to check the structure of your table. \
Use `None\' for empty fields and make sure you provide a value for each column."

def test_append_non_persistent_tables():
    teilnehmer = Table("Vorname", "Nachname")
    teilnehmer.append("Hans", "Schmidt")
    teilnehmer.append("Peter", "Müller")
    assert str(teilnehmer) == "[{'Vorname': 'Hans', 'Nachname': 'Schmidt'}, {'Vorname': 'Peter', 'Nachname': 'Müller'}]"

def test_double_append_non_persistent_tables():
    teilnehmer = Table("Vorname", "Nachname")
    teilnehmer.append("Hans", "Schmidt")
    with pytest.raises(TypeError) as exac_info:
        teilnehmer.append("Hans", "Schmidt")

    assert str(exac_info.value) == "The entry ['Hans', 'Schmidt'] you are trying to append already exists in this table."

def test_no_args_append_non_persistent_tables():
    teilnehmer = Table("Vorname", "Nachname")
    with pytest.raises(TypeError) as exac_info:
        teilnehmer.append()

    assert str(exac_info.value) == "Table has 2 columns, but 0 value/s are provided. \
Please use tableInfo() to check the structure of your table. \
Use `None' for empty fields and make sure you provide a value for each column."


# remove
def test_nonexist_remove_non_persistent_tables():
    teilnehmer = Table("Vorname", "Nachname")
    teilnehmer.append("Hans", "Schmidt")
    teilnehmer.append("Peter", "Müller")
    with pytest.raises(TypeError) as exac_info:
        teilnehmer.remove("Hans", "Bumi")
    
    assert str(exac_info.value) == "The entry ['Hans', 'Bumi'] you are trying \
to remove does not exist in this table."

def test_remove_non_persistent_tables():
    teilnehmer = Table("Vorname", "Nachname")
    teilnehmer.append("Hans", "Schmidt")
    teilnehmer.append("Peter", "Müller")
    teilnehmer.remove("Hans", "Schmidt")
    assert str(teilnehmer) == "[{'Vorname': 'Peter', 'Nachname': 'Müller'}]"

def test_different_args_remove_non_persistent_tables():
    teilnehmer = Table("Vorname", "Nachname")
    teilnehmer.append("Hans", "Schmidt")
    teilnehmer.append("Peter", "Müller")
    with pytest.raises(TypeError) as exac_info:
        teilnehmer.remove("Peter", "Müller", 23)
    
    assert str(exac_info.value) == "Table has 2 columns, but 3 value/s are provided. \
Please use tableInfo() to check the structure of your table. \
Use `None' for empty fields and make sure you provide a value for each column."

def test_no_args_remove_non_persistent_tables():
    teilnehmer = Table("Vorname", "Nachname")
    teilnehmer.append("Hans", "Schmidt")
    teilnehmer.append("Peter", "Müller")
    with pytest.raises(TypeError) as exac_info:
        teilnehmer.remove()

    assert str(exac_info.value) == "Table has 2 columns, but 0 value/s are provided. \
Please use tableInfo() to check the structure of your table. \
Use `None' for empty fields and make sure you provide a value for each column."

# Testting persistent tables

def test_no_args_persistent_table(create_empty_database):
    DB = Database("meine_datenbank")
    with pytest.raises(TypeError) as exac_info:
        DB.teilnehmer = Table()

    assert str(exac_info.value) == "Please specify at least one column for your table."


def test_set_persistent_tables(create_empty_database):
    DB = Database("meine_datenbank")
    DB.teilnehmer = Table("Vorname", "Nachname")
    assert str(DB.teilnehmer) == "[]"

# append
def test_different_args_append_persistent_tables(create_empty_database):
    DB = Database("meine_datenbank")
    DB.teilnehmer = Table("Vorname", "Nachname")
    DB.teilnehmer.append("Hans", "Schmidt")
    with pytest.raises(TypeError) as exac_info:
        DB.teilnehmer.append("Peter", "Müller", 23)
    
    assert str(exac_info.value) == "Table has 2 columns, but 3 value/s are provided. \
Please use tableInfo() to check the structure of your table. \
Use `None' for empty fields and make sure you provide a value for each column."

def test_append_persistent_tables(create_empty_database):
    DB = Database("meine_datenbank")
    DB.teilnehmer = Table("Vorname", "Nachname")
    DB.teilnehmer.append("Hans", "Schmidt")
    DB.teilnehmer.append("Peter", "Müller")
    assert str(DB.teilnehmer) == "[{'Vorname': 'Hans', 'Nachname': 'Schmidt'}, {'Vorname': 'Peter', 'Nachname': 'Müller'}]"

def test_double_append_persistent_tables(create_empty_database):
    DB = Database("meine_datenbank")
    DB.teilnehmer = Table("Vorname", "Nachname")
    DB.teilnehmer.append("Hans", "Schmidt")
    with pytest.raises(TypeError) as exac_info:
        DB.teilnehmer.append("Hans", "Schmidt")

    assert str(exac_info.value) == "The entry ['Hans', 'Schmidt'] you are trying to append already exists in table teilnehmer."

def test_no_args_append_persistent_tables(create_empty_database):
    DB = Database("meine_datenbank")
    DB.teilnehmer = Table("Vorname", "Nachname")
    with pytest.raises(TypeError) as exac_info:
        DB.teilnehmer.append()

    assert str(exac_info.value) == "Table has 2 columns, but 0 value/s are provided. \
Please use tableInfo() to check the structure of your table. \
Use `None' for empty fields and make sure you provide a value for each column."


# remove
def test_nonexist_remove_persistent_tables(create_empty_database):
    DB = Database("meine_datenbank")
    DB.teilnehmer = Table("Vorname", "Nachname")
    DB.teilnehmer.append("Hans", "Schmidt")
    DB.teilnehmer.append("Peter", "Müller")
    with pytest.raises(TypeError) as exac_info:
        DB.teilnehmer.remove("Hans", "Bumi")
    
    assert str(exac_info.value) == "The entry ['Hans', 'Bumi'] you are trying to \
remove does not exist in table teilnehmer."

def test_remove_persistent_tables(create_empty_database):
    DB = Database("meine_datenbank")
    DB.teilnehmer = Table("Vorname", "Nachname")
    DB.teilnehmer.append("Hans", "Schmidt")
    DB.teilnehmer.append("Peter", "Müller")
    DB.teilnehmer.remove("Hans", "Schmidt")
    assert str(DB.teilnehmer) == "[{'Vorname': 'Peter', 'Nachname': 'Müller'}]"

def test_different_args_remove_persistent_tables(create_empty_database):
    DB = Database("meine_datenbank")
    DB.teilnehmer = Table("Vorname", "Nachname")
    DB.teilnehmer.append("Hans", "Schmidt")
    DB.teilnehmer.append("Peter", "Müller")
    with pytest.raises(TypeError) as exac_info:
        DB.teilnehmer.remove("Peter", "Müller", 23)
    
    assert str(exac_info.value) == "The entry ['Peter', 'Müller', 23] you are \
trying to remove does not exist in table teilnehmer."

def test_no_args_remove_persistent_tables(create_empty_database):
    DB = Database("meine_datenbank")
    DB.teilnehmer = Table("Vorname", "Nachname")
    DB.teilnehmer.append("Hans", "Schmidt")
    DB.teilnehmer.append("Peter", "Müller")
    with pytest.raises(TypeError) as exac_info:
        DB.teilnehmer.remove()

    assert str(exac_info.value) == "The entry [] you are trying to remove does not exist in table teilnehmer."

def test_iteration_persistent_one(create_empty_database):
    DB = Database("meine_datenbank")
    DB.teilnehmer = Table("Vorname", "Age")
    DB.teilnehmer.append("Hans", 25)
    DB.teilnehmer.append("Peter", 35)
    DB.teilnehmer.append("Lara", 19)
    DB.teilnehmer.append("Sophie", 39)

    unter_30 = []
    for eintrag in DB.teilnehmer:
        if eintrag["Age"] < 30:
            unter_30.append(eintrag)

    assert str(unter_30) == "[{'Vorname': 'Hans', 'Age': 25}, {'Vorname': 'Lara', 'Age': 19}]"

def test_iteration_persistent_two(create_empty_database):
    DB = Database("meine_datenbank")
    DB.teilnehmer = Table("Vorname", "Age")
    DB.teilnehmer.append("Hans", 25)
    DB.teilnehmer.append("Peter", 35)
    DB.teilnehmer.append("Lara", 19)
    DB.teilnehmer.append("Sophie", 39)

    DB.junioren = Table("Vorname", "Age")
    DB.senioren = Table("Vorname", "Age")

    for eintrag in DB.teilnehmer:
        if eintrag["Age"] < 26:
            DB.junioren.append(eintrag)
        else:
            DB.senioren.append(eintrag)

    assert str(DB.junioren) == "[{'Vorname': 'Hans', 'Age': 25}, {'Vorname': 'Lara', 'Age': 19}]"
    assert str(DB.senioren) ==  "[{'Vorname': 'Peter', 'Age': 35}, {'Vorname': 'Sophie', 'Age': 39}]"
