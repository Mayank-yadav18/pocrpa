package com.pocrpa.security;

import com.pocrpa.user.User;
import com.pocrpa.user.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Runs on every request. If the request carries "Authorization: Bearer <token>"
 * and the token is valid, the user is marked as logged in for this request.
 * The role is re-read from the database, so a role change or a deactivated
 * account takes effect immediately (no waiting for the token to expire).
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository users;

    public JwtAuthFilter(JwtService jwtService, UserRepository users) {
        this.jwtService = jwtService;
        this.users = users;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7);
            jwtService.parseUserId(token)
                    .flatMap(users::findById)
                    .filter(u -> "ACTIVE".equals(u.getStatus()))
                    .ifPresent(u -> authenticate(u));
        }
        chain.doFilter(request, response);
    }

    private void authenticate(User u) {
        AuthUser principal = new AuthUser(u.getId(), u.getEmail(), u.getFullName(), u.getRole());
        var auth = new UsernamePasswordAuthenticationToken(
                principal, null, List.of(new SimpleGrantedAuthority("ROLE_" + u.getRole().name())));
        SecurityContextHolder.getContext().setAuthentication(auth);
    }
}
