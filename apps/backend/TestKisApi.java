import org.springframework.web.client.RestClient;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClientResponseException;
import java.util.Map;

public class TestKisApi {
    public static void main(String[] args) {
        String tokenBaseUrl = "https://openapi.koreainvestment.com:9443";
        String KIS_TOKEN_PATH = "/oauth2/tokenP";
        
        String appKey = "PSDiRapQlFaEEuaZtGjbcWJGzWsVTaPJ1pq8";
        String appSecret = "uxTkrzx8ny0oK634cXdMfS7BKbu6r+U2s7kJ/uvh9y90z5VSdShZ7HC9o+9LTmDpYCsj85lDZjUMvc5JfJfZgMiyV2xUaE5P5WDgsG5Wls7OfWkfE0MlL5WJE3Q5ORybPJpS/gEWQSsSXsun7mC5rfske+AwLBFbuMItpZaEpH7gnrCnICQ=";
        
        Map<String, String> body = Map.of(
                "grant_type", "client_credentials",
                "appkey", appKey,
                "appsecret", appSecret
        );
        
        RestClient restClient = RestClient.create();
        
        try {
            Map response = restClient.post()
                    .uri(tokenBaseUrl + KIS_TOKEN_PATH)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);
            System.out.println("Success: " + response);
        } catch (RestClientResponseException e) {
            System.err.println("Error Status: " + e.getStatusCode());
            System.err.println("Error Body: " + e.getResponseBodyAsString());
        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
