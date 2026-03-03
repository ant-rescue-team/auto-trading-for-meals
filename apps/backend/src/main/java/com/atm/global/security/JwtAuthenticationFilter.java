package com.atm.global.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    // private final JwtTokenProvider jwtTokenProvider; // 토큰 검증, 추출 역할을 하는 클래스(별도
    // 구현 필요)

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        try {
            String jwt = getJwtFromRequest(request);

            // if (StringUtils.hasText(jwt) && jwtTokenProvider.validateToken(jwt)) {
            // Long userId = jwtTokenProvider.getUserIdFromToken(jwt);
            if (StringUtils.hasText(jwt)) {

                // --- 뼈대: 여기서 실제로는 위 주석처럼 TokenProvider를 통해 유효성 검증 후 userId를 꺼냅니다 ---
                Long dummyUserId = 1L; // (테스트용) 실제로는 토큰 파싱 후 나온 userId를 넣습니다.

                // 인가(Authorization) 처리를 위해 SecurityContext에 인증 객체를 저장합니다.
                // 첫번째 파라미터(Principal)에 userId를 넣게 되면 컨트롤러의 @AuthenticationPrincipal Long userId
                // 로 받을 수 있습니다.
                UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                        dummyUserId, null, null); // 권한(Authorities) 자리엔 null 혹은 사용자의 권한 리스트(ROLE_USER 등) 입력

                authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                SecurityContextHolder.getContext().setAuthentication(authentication);
            }
        } catch (Exception ex) {
            // 토큰 파싱이나 검증 과정에서 오류가 발생한 경우 필터 단에서 처리
            logger.error("Could not set user authentication in security context", ex);
        }

        filterChain.doFilter(request, response);
    }

    private String getJwtFromRequest(HttpServletRequest request) {
        String bearerToken = request.getHeader("Authorization");
        if (StringUtils.hasText(bearerToken) && bearerToken.startsWith("Bearer ")) {
            return bearerToken.substring(7);
        }
        return null;
    }
}
