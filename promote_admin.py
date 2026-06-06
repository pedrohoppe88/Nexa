import os
import sys
import django

# Setup Django environment
sys.path.append(os.path.dirname(os.path.abspath(__file__)) + "/backend")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "nexa_backend.settings")
django.setup()

from nexa_backend.db_accounts import list_all_accounts, update_account_role

def promote_first_user():
    accounts = list_all_accounts()
    if not accounts:
        print("No accounts found in database.")
        return
    
    first_account = accounts[-1] # Usually the first created
    print(f"Promoting user: {first_account['email']} (ID: {first_account['id']}) to super_admin...")
    
    if update_account_role(first_account['id'], "super_admin"):
        print("Success!")
    else:
        print("Failed to update role.")

if __name__ == "__main__":
    promote_first_user()
