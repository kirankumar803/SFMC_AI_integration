const readline = require('readline');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const askQuestion = (query) => {
    return new Promise(resolve => rl.question(query, resolve));
};

async function main() {
    console.log("=== Salesforce Marketing Cloud Data Extension Creator ===");

    const subdomain = (await askQuestion("Enter your SFMC Subdomain (e.g., mc123456789-xxxxxx): ")).trim();
    if (!subdomain) {
        console.log("Subdomain is required.");
        rl.close();
        return;
    }

    const clientId = (await askQuestion("Enter your API Client ID: ")).trim();
    const clientSecret = (await askQuestion("Enter your API Client Secret: ")).trim();

    const authUrl = `https://${subdomain}.auth.marketingcloudapis.com/v2/token`;

    console.log("\nAuthenticating...");
    const authPayload = {
        grant_type: "client_credentials",
        client_id: clientId,
        client_secret: clientSecret
    };

    let accessToken;
    try {
        const authResponse = await fetch(authUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(authPayload)
        });

        if (!authResponse.ok) {
            console.log(`Authentication failed! Status Code: ${authResponse.status}`);
            const errorText = await authResponse.text();
            console.log(errorText);
            rl.close();
            return;
        }

        const authData = await authResponse.json();
        accessToken = authData.access_token;
        console.log("Authentication successful!");
    } catch (e) {
        console.log(`Failed to connect to SFMC authentication endpoint: ${e.message}`);
        rl.close();
        return;
    }

    const deName = (await askQuestion("\nEnter the Data Extension Name: ")).trim();
    let deCustomerKey = (await askQuestion("Enter the Customer Key (External Key) [Leave blank to auto-generate]: ")).trim();
    if (!deCustomerKey) {
        deCustomerKey = deName.replace(/\s+/g, '_');
    }

    console.log("\nLet's add fields. (Type 'done' as the field name when you are finished)");
    const fields = [];

    while (true) {
        const fieldName = (await askQuestion("\nField Name (or 'done'): ")).trim();
        if (fieldName.toLowerCase() === 'done') {
            if (fields.length === 0) {
                console.log("You must add at least one field.");
                continue;
            }
            break;
        }

        let fieldType = (await askQuestion("Field Type (Text, Number, Date, Boolean, EmailAddress) [Text]: ")).trim();
        if (!fieldType) fieldType = "Text";

        const isPrimaryStr = (await askQuestion("Is Primary Key? (y/n) [n]: ")).trim().toLowerCase();
        const isPrimary = isPrimaryStr === 'y';
        
        let isNullable = false;
        if (!isPrimary) {
            const isNullableStr = (await askQuestion("Is Nullable? (y/n) [y]: ")).trim().toLowerCase();
            isNullable = isNullableStr !== 'n';
        }

        const fieldDef = {
            name: fieldName,
            fieldType: fieldType,
            isPrimaryKey: isPrimary,
            isRequired: !isNullable // SOAP uses IsRequired instead of IsNullable
        };

        if (fieldType.toLowerCase() === "text") {
            let lengthStr = (await askQuestion("Max Length [254]: ")).trim();
            if (!lengthStr) lengthStr = "254";
            let length = parseInt(lengthStr, 10);
            fieldDef.maxLength = isNaN(length) ? 254 : length;
        }

        fields.push(fieldDef);
    }

    const isSendableStr = (await askQuestion("\nIs this Data Extension Sendable? (y/n) [n]: ")).trim().toLowerCase();
    const isSendable = isSendableStr === 'y';

    console.log(`\nCreating Data Extension '${deName}' using SOAP API...`);
    const soapUrl = `https://${subdomain}.soap.marketingcloudapis.com/Service.asmx`;

    let fieldsXml = '';
    for (const f of fields) {
        fieldsXml += `
               <Field>
                  <Name>${f.name}</Name>
                  <FieldType>${f.fieldType}</FieldType>
                  <IsPrimaryKey>${f.isPrimaryKey}</IsPrimaryKey>
                  <IsRequired>${f.isRequired}</IsRequired>
                  ${f.maxLength ? `<MaxLength>${f.maxLength}</MaxLength>` : ''}
               </Field>`;
    }

    const soapEnvelope = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
   <soapenv:Header>
      <fueloauth xmlns="http://exacttarget.com">${accessToken}</fueloauth>
   </soapenv:Header>
   <soapenv:Body>
      <CreateRequest xmlns="http://exacttarget.com/wsdl/partnerAPI">
         <Objects xsi:type="DataExtension">
            <CustomerKey>${deCustomerKey}</CustomerKey>
            <Name>${deName}</Name>
            <IsSendable>${isSendable}</IsSendable>
            <Fields>
               ${fieldsXml}
            </Fields>
         </Objects>
      </CreateRequest>
   </soapenv:Body>
</soapenv:Envelope>`;

    try {
        const response = await fetch(soapUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'text/xml; charset=utf-8',
                'SOAPAction': 'Create'
            },
            body: soapEnvelope
        });

        const responseText = await response.text();

        if (response.status === 200) {
            if (responseText.includes('<StatusCode>OK</StatusCode>')) {
                console.log("\nData Extension created successfully!");
            } else {
                console.log("\nFailed to create Data Extension. SOAP Response:");
                console.log(responseText);
            }
        } else {
            console.log(`\nFailed to create Data Extension. Status Code: ${response.status}`);
            console.log(responseText);
        }
    } catch (e) {
        console.log(`Failed to connect to SFMC SOAP API: ${e.message}`);
    }

    rl.close();
}

main();
