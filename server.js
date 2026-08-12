require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const port = 8080;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/create-de', async (req, res) => {
    try {
        const { SFMC_SUBDOMAIN, SFMC_CLIENT_ID, SFMC_CLIENT_SECRET } = process.env;

        if (!SFMC_SUBDOMAIN || !SFMC_CLIENT_ID || !SFMC_CLIENT_SECRET) {
            return res.status(500).json({ error: 'Missing SFMC credentials in .env file.' });
        }

        const { deName, deCustomerKey, isSendable, fields } = req.body;

        if (!deName || !fields || fields.length === 0) {
            return res.status(400).json({ error: 'Missing required Data Extension parameters.' });
        }

        // 1. Authenticate
        const authUrl = `https://${SFMC_SUBDOMAIN}.auth.marketingcloudapis.com/v2/token`;
        const authPayload = {
            grant_type: "client_credentials",
            client_id: SFMC_CLIENT_ID,
            client_secret: SFMC_CLIENT_SECRET
        };

        const authResponse = await fetch(authUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(authPayload)
        });

        if (!authResponse.ok) {
            const errorText = await authResponse.text();
            return res.status(401).json({ error: 'Authentication failed', details: errorText });
        }

        const authData = await authResponse.json();
        const accessToken = authData.access_token;

        // 2. Build SOAP Envelope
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
            <CustomerKey>${deCustomerKey || deName.replace(/\\s+/g, '_')}</CustomerKey>
            <Name>${deName}</Name>
            <IsSendable>${isSendable}</IsSendable>
            <Fields>
               ${fieldsXml}
            </Fields>
         </Objects>
      </CreateRequest>
   </soapenv:Body>
</soapenv:Envelope>`;

        const soapUrl = `https://${SFMC_SUBDOMAIN}.soap.marketingcloudapis.com/Service.asmx`;

        const soapResponse = await fetch(soapUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'text/xml; charset=utf-8',
                'SOAPAction': 'Create'
            },
            body: soapEnvelope
        });

        const responseText = await soapResponse.text();

        if (soapResponse.status === 200 && responseText.includes('<StatusCode>OK</StatusCode>')) {
            res.status(200).json({ message: 'Data Extension created successfully!' });
        } else {
            res.status(500).json({ error: 'Failed to create Data Extension', details: responseText });
        }
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Internal Server Error', details: e.message });
    }
});

app.listen(port, () => {
    console.log(`Server is running at http://localhost:${port}`);
});
