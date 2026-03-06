package com.atm.domain.auth.jwt;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;


import java.security.Key;
import java.util.Date;

@Component
public class JwtTokenProvider {

    @Value("${jwt.secret}")
    private String secretKey;

    @Value("${jwt.access-token-expiration}")
    private long accessTokenExpiration;

    private Key key;

    @PostConstruct
    protected void init(){
        this.key =
                Keys.hmacShaKeyFor(secretKey.getBytes());
    }

    //유저 ID를 받아서 Access Token 만드는 메서드
    public String createAccessToken(Long userId) {
        Date now = new Date();

        return Jwts.builder()
                .setSubject(userId.toString())
                .setIssuedAt(now)   // 발행 시간
                .setExpiration(new Date(now.getTime() + accessTokenExpiration)) // 만료 시간
                .signWith(key, SignatureAlgorithm.HS256) // 암호화 알고리즘과 키
                .compact();
    }


    //토큰에서 유저 ID를 다시 꺼내는 메서드
    public Long getUserIdFromToken(String token){
        return Long.parseLong(Jwts.parserBuilder()
                .setSigningKey(key)
                .build()
                .parseClaimsJws(token)
                .getBody()
                .getSubject());
    }

    //토큰이 유효한지 확인하는 메서드
    public boolean validateToken(String token) {
        try {
            Jwts.parserBuilder().setSigningKey(key).build().parseClaimsJws(token);
            return true;
        } catch (Exception e) {
            return false;
        }
    }


}
