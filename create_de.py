import requests
import json
import getpass
import sys

def main():
    print("=== Salesforce Marketing Cloud Data Extension Creator ===")
    
    subdomain = input("Enter your SFMC Subdomain (e.g., mc123456789-xxxxxx): ").strip()
    if not subdomain:
        print("Subdomain is required.")
        return

    client_id = input("Enter your API Client ID: ").strip()
    client_secret = getpass.getpass("Enter your API Client Secret: ").strip()
    
    auth_url = f"https://{subdomain}.auth.marketingcloudapis.com/v2/token"
    
    # 1. Get Access Token
    print("\nAuthenticating...")
    auth_payload = {
        "grant_type": "client_credentials",
        "client_id": client_id,
        "client_secret": client_secret
    }
    
    try:
        auth_response = requests.post(auth_url, json=auth_payload)
    except Exception as e:
        print(f"Failed to connect to SFMC authentication endpoint: {e}")
        return

    if auth_response.status_code != 200:
        print(f"Authentication failed! Status Code: {auth_response.status_code}")
        print(auth_response.text)
        return
        
    access_token = auth_response.json().get("access_token")
    print("Authentication successful!")
    
    # 2. Gather Data Extension Details
    de_name = input("\nEnter the Data Extension Name: ").strip()
    de_customer_key = input("Enter the Customer Key (External Key) [Leave blank to auto-generate]: ").strip()
    if not de_customer_key:
        de_customer_key = de_name.replace(" ", "_")
        
    print("\nLet's add fields. (Type 'done' as the field name when you are finished)")
    fields = []
    
    while True:
        field_name = input("\nField Name (or 'done'): ").strip()
        if field_name.lower() == 'done':
            if len(fields) == 0:
                print("You must add at least one field.")
                continue
            break
            
        field_type = input("Field Type (Text, Number, Date, Boolean, EmailAddress) [Text]: ").strip() or "Text"
        
        is_primary = input("Is Primary Key? (y/n) [n]: ").strip().lower() == 'y'
        is_nullable = False if is_primary else (input("Is Nullable? (y/n) [y]: ").strip().lower() != 'n')
        
        field_def = {
            "name": field_name,
            "fieldType": field_type,
            "isPrimaryKey": is_primary,
            "isNullable": is_nullable
        }
        
        if field_type.lower() == "text":
            length = input("Max Length [254]: ").strip() or "254"
            try:
                field_def["maxLength"] = int(length)
            except ValueError:
                field_def["maxLength"] = 254
            
        fields.append(field_def)
        
    is_sendable = input("\nIs this Data Extension Sendable? (y/n) [n]: ").strip().lower() == 'y'
    
    # 3. Create Data Extension
    print(f"\nCreating Data Extension '{de_name}'...")
    rest_url = f"https://{subdomain}.rest.marketingcloudapis.com/data/v1/customobjects"
    
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json"
    }
    
    payload = {
        "name": de_name,
        "customerKey": de_customer_key,
        "description": "Created via API script",
        "isSendable": is_sendable,
        "fields": fields
    }
    
    try:
        response = requests.post(rest_url, headers=headers, json=payload)
    except Exception as e:
        print(f"Failed to connect to SFMC REST API: {e}")
        return
    
    if response.status_code in (200, 201):
        print("\nData Extension created successfully!")
        print(json.dumps(response.json(), indent=2))
    else:
        print(f"\nFailed to create Data Extension. Status Code: {response.status_code}")
        print(response.text)

if __name__ == "__main__":
    main()
